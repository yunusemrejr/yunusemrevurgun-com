<?php
/**
 * Rate Limiting System
 * Prevents spam and abuse by limiting requests per IP/timeframe
 */

class RateLimiter {
    private static $storageFile = 'rate_limit_storage.json';
    private static $maxAttempts = 3; // Max attempts per window
    private static $windowMinutes = 15; // Time window in minutes
    private static $lockoutMinutes = 60; // Lockout period in minutes
    
    /**
     * Check if IP is rate limited
     */
    public static function isRateLimited($ip = null) {
        if ($ip === null) {
            $ip = self::getClientIP();
        }
        
        return self::isLimitedIn(self::loadData(), $ip, time());
    }
    
    /**
     * Is the IP locked out or at the attempt limit in the given data? Pure: no I/O.
     */
    private static function isLimitedIn(array $data, $ip, $currentTime) {
        // Check if IP is in lockout period
        if (isset($data['lockouts'][$ip]) && ($currentTime - $data['lockouts'][$ip]) < (self::$lockoutMinutes * 60)) {
            return true;
        }
        
        // Count attempts in the current window
        $windowStart = $currentTime - (self::$windowMinutes * 60);
        $attempts = 0;
        foreach ($data['attempts'][$ip] ?? [] as $timestamp) {
            if ($timestamp > $windowStart) {
                $attempts++;
            }
        }
        
        return $attempts >= self::$maxAttempts;
    }
    
    /**
     * Add one attempt for the IP to the given data and lock the IP out when it
     * reaches the limit. Data is the array handed to an updateData() mutator.
     */
    private static function addAttempt(array &$data, $ip, $currentTime) {
        $windowStart = $currentTime - (self::$windowMinutes * 60);
        
        // Add current attempt, then drop attempts that left the window
        $attempts = $data['attempts'][$ip] ?? [];
        $attempts[] = $currentTime;
        $data['attempts'][$ip] = array_values(array_filter($attempts, function($timestamp) use ($windowStart) {
            return $timestamp > $windowStart;
        }));
        
        // Check if should be locked out
        if (count($data['attempts'][$ip]) >= self::$maxAttempts) {
            $data['lockouts'][$ip] = $currentTime;
        }
    }
    
    /**
     * Record an attempt
     */
    public static function recordAttempt($ip = null) {
        if ($ip === null) {
            $ip = self::getClientIP();
        }
        
        self::updateData(function (array &$data) use ($ip) {
            self::addAttempt($data, $ip, time());
        });
    }
    
    /**
     * Check the limit and record the attempt in one locked step, so concurrent
     * requests cannot all pass the check before any is counted. Returns true when
     * the attempt was reserved and persisted; false when the IP is limited or the
     * reservation could not be saved. Callers must not send on false.
     * Tell the two apart with isRateLimited() if the answer differs.
     */
    public static function reserve($ip = null) {
        if ($ip === null) {
            $ip = self::getClientIP();
        }
        
        $reserved = false;
        $saved = self::updateData(function (array &$data) use ($ip, &$reserved) {
            $currentTime = time();
            if (self::isLimitedIn($data, $ip, $currentTime)) {
                return;
            }
            self::addAttempt($data, $ip, $currentTime);
            $reserved = true;
        });
        
        return $saved && $reserved;
    }
    
    /**
     * Get remaining attempts for IP
     */
    public static function getRemainingAttempts($ip = null) {
        if ($ip === null) {
            $ip = self::getClientIP();
        }
        
        $data = self::loadData();
        $currentTime = time();
        $windowStart = $currentTime - (self::$windowMinutes * 60);
        
        if (!isset($data['attempts'][$ip])) {
            return self::$maxAttempts;
        }
        
        $attempts = 0;
        foreach ($data['attempts'][$ip] as $timestamp) {
            if ($timestamp > $windowStart) {
                $attempts++;
            }
        }
        
        return max(0, self::$maxAttempts - $attempts);
    }
    
    /**
     * Get lockout time remaining
     */
    public static function getLockoutTimeRemaining($ip = null) {
        if ($ip === null) {
            $ip = self::getClientIP();
        }
        
        $data = self::loadData();
        $currentTime = time();
        
        if (!isset($data['lockouts'][$ip])) {
            return 0;
        }
        
        $lockoutEnd = $data['lockouts'][$ip] + (self::$lockoutMinutes * 60);
        return max(0, $lockoutEnd - $currentTime);
    }
    
    /**
     * Get client IP address (Cloudflare-aware)
     */
    public static function getClientIP() {
        $peer = $_SERVER['REMOTE_ADDR'] ?? 'unknown';
        // Only Cloudflare peers may supply CF-Connecting-IP. Arbitrary forwarded
        // headers otherwise let a direct client choose a fresh rate-limit identity.
        // Sources: https://www.cloudflare.com/ips-v4 and /ips-v6 (2026-09-09).
        $ranges = ['173.245.48.0/20','103.21.244.0/22','103.22.200.0/22','103.31.4.0/22',
            '141.101.64.0/18','108.162.192.0/18','190.93.240.0/20','188.114.96.0/20',
            '197.234.240.0/22','198.41.128.0/17','162.158.0.0/15','104.16.0.0/13',
            '104.24.0.0/14','172.64.0.0/13','131.0.72.0/22','2400:cb00::/32',
            '2606:4700::/32','2803:f800::/32','2405:b500::/32','2405:8100::/32',
            '2a06:98c0::/29','2c0f:f248::/32'];
        $forwarded = $_SERVER['HTTP_CF_CONNECTING_IP'] ?? '';
        if (is_string($forwarded) && filter_var($forwarded, FILTER_VALIDATE_IP)) {
            foreach ($ranges as $range) {
                if (self::inNetwork($peer, $range)) return $forwarded;
            }
        }
        return $peer;
    }

    private static function inNetwork(string $ip, string $network): bool {
        [$address, $bits] = explode('/', $network);
        $packed = @inet_pton($ip);
        $base = inet_pton($address);
        if ($packed === false || strlen($packed) !== strlen($base)) return false;
        $whole = intdiv((int)$bits, 8);
        $rest = (int)$bits % 8;
        return substr($packed, 0, $whole) === substr($base, 0, $whole)
            && (!$rest || ((ord($packed[$whole]) ^ ord($base[$whole])) & (255 << (8 - $rest))) === 0);
    }

    /**
     * Bring stored data to the expected shape: missing or malformed buckets
     * become empty arrays. Other keys (the admin login guard) are kept.
     */
    private static function normalizeData($data) {
        if (!is_array($data)) {
            $data = [];
        }
        foreach (['attempts', 'lockouts'] as $bucket) {
            if (!isset($data[$bucket]) || !is_array($data[$bucket])) {
                $data[$bucket] = [];
            }
        }
        return $data;
    }

    private static function storagePath() {
        return __DIR__ . '/../' . self::$storageFile;
    }

    /**
     * Stable sidecar lock file. The data file is replaced by rename(), so a lock on
     * the data file itself would not survive the swap; every reader and writer
     * locks this file instead.
     */
    private static function lockPath() {
        return self::storagePath() . '.lock';
    }

    /**
     * Load rate limit data under a shared lock. The data file is only ever replaced
     * whole (rename), so a reader sees the old or the new content, never a part.
     * A storage failure is logged and reads as empty.
     */
    public static function loadData() {
        $filePath = self::storagePath();
        
        if (!file_exists($filePath)) {
            return self::normalizeData([]);
        }
        
        $lock = @fopen(self::lockPath(), 'cb');
        $locked = $lock !== false && flock($lock, LOCK_SH);
        if (!$locked) {
            error_log('RateLimiter: cannot take the shared lock on ' . basename(self::lockPath()) . ', reading without it');
        }
        $content = @file_get_contents($filePath);
        if ($lock !== false) {
            flock($lock, LOCK_UN);
            fclose($lock);
        }
        if ($content === false) {
            error_log('RateLimiter: cannot read ' . self::$storageFile);
            return self::normalizeData([]);
        }
        
        return self::decodeData($content);
    }

    private static function decodeData($content) {
        if (!is_string($content) || trim($content) === '') {
            return self::normalizeData([]);
        }
        $data = json_decode($content, true);
        if (!is_array($data)) {
            error_log('RateLimiter: ' . self::$storageFile . ' is not valid JSON, starting from empty data');
        }
        return self::normalizeData($data);
    }

    /**
     * Read, change and write the stored data as one step under an exclusive lock
     * on the sidecar lock file, so concurrent requests cannot overwrite each
     * other's changes. The new content is written completely to a temp file in the
     * same directory and swapped in with rename(); on any failure the old file is
     * left as it was. The mutator receives the normalised data by reference.
     * Returns false (after logging) when the change could not be saved.
     */
    public static function updateData(callable $mutator) {
        $filePath = self::storagePath();
        $lock = @fopen(self::lockPath(), 'cb');
        if ($lock === false) {
            error_log('RateLimiter: cannot open ' . basename(self::lockPath()));
            return false;
        }
        
        $tmpPath = false;
        try {
            if (!flock($lock, LOCK_EX)) {
                error_log('RateLimiter: cannot take the exclusive lock on ' . basename(self::lockPath()));
                return false;
            }
            
            $content = file_exists($filePath) ? @file_get_contents($filePath) : '';
            if ($content === false) {
                error_log('RateLimiter: cannot read ' . self::$storageFile . ', leaving it unchanged');
                return false;
            }
            $data = self::decodeData($content);
            $mutator($data);
            
            $json = json_encode($data);
            if ($json === false) {
                error_log('RateLimiter: cannot encode data: ' . json_last_error_msg());
                return false;
            }
            
            $tmpPath = @tempnam(dirname($filePath), self::$storageFile . '.');
            $out = $tmpPath === false ? false : @fopen($tmpPath, 'wb');
            if ($out === false) {
                error_log('RateLimiter: cannot create a temp file next to ' . self::$storageFile);
                return false;
            }
            $ok = fwrite($out, $json) === strlen($json) && fflush($out);
            if ($ok && function_exists('fsync')) {
                $ok = fsync($out);
            }
            $closed = fclose($out);
            if (!$ok || !$closed) {
                error_log('RateLimiter: cannot write the new ' . self::$storageFile . ', keeping the old one');
                return false;
            }
            
            // tempnam() makes a 0600 file; keep the live file's mode (0644 for a new one).
            @chmod($tmpPath, file_exists($filePath) ? (fileperms($filePath) & 0777) : 0644);
            if (!@rename($tmpPath, $filePath)) {
                error_log('RateLimiter: cannot replace ' . self::$storageFile . ', keeping the old one');
                return false;
            }
            $tmpPath = false;
            return true;
        } finally {
            if ($tmpPath !== false) {
                @unlink($tmpPath);
            }
            flock($lock, LOCK_UN);
            fclose($lock);
        }
    }
    
    /**
     * Clean up old data
     */
    public static function cleanup() {
        self::updateData(function (array &$data) {
            $currentTime = time();
            $cleanupTime = $currentTime - (24 * 60 * 60); // 24 hours ago
            
            // Clean old attempts
            foreach ($data['attempts'] as $ip => $attempts) {
                $data['attempts'][$ip] = array_values(array_filter((array)$attempts, function($timestamp) use ($cleanupTime) {
                    return $timestamp > $cleanupTime;
                }));
                
                if (empty($data['attempts'][$ip])) {
                    unset($data['attempts'][$ip]);
                }
            }
            
            // Clean old lockouts
            foreach ($data['lockouts'] as $ip => $lockoutTime) {
                if ($lockoutTime < $cleanupTime) {
                    unset($data['lockouts'][$ip]);
                }
            }
        });
    }
}
?>
