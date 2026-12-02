<?php
// Get the project root directory using __DIR__
$projectRoot = dirname(__DIR__);

require_once dirname(__DIR__) . '/config/setPath.php';

 
require_once __DIR__ . '/Database.php';

class Contact {
    private $db;
    private $recipientEmail = 'yunus@yunus.email';
    private $senderEmail = 'yunus@yunusemrevurgun.com';
    private $useMailer = false;

    // SMTP settings
    private $smtpHost = 'yunusemrevurgun.com';
    private $smtpPort = 465;
    private $smtpUsername = 'yunus@yunusemrevurgun.com';
    private $smtpPassword = null; // Must be configured via config/mail.php

    public function __construct() {
        $this->db = Database::getInstance()->getConnection();
        $this->createTableIfNotExists();
        
        // Check if PHPMailer is available
        if (file_exists(__DIR__ . '/../vendor/autoload.php')) {
            require_once __DIR__ . '/../vendor/autoload.php';
            $this->useMailer = true;
            
            // Load mail configuration if exists
            if (file_exists(__DIR__ . '/../config/mail.php')) {
                $config = require __DIR__ . '/../config/mail.php';
                $this->smtpHost = $config['smtp_host'];
                $this->smtpPort = $config['smtp_port'];
                $this->smtpUsername = $config['smtp_username'];
                $this->smtpPassword = $config['smtp_password'];
            }
        }
    }

    private function createTableIfNotExists() {
        $driver = $this->db->getAttribute(PDO::ATTR_DRIVER_NAME);

        if ($driver === 'sqlite') {
            $query = "CREATE TABLE IF NOT EXISTS contact_messages (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                name TEXT NOT NULL,
                email TEXT NOT NULL,
                subject TEXT NOT NULL,
                message TEXT NOT NULL,
                created_at TEXT DEFAULT CURRENT_TIMESTAMP,
                status TEXT DEFAULT 'new'
            )";
        } else {
            $query = "CREATE TABLE IF NOT EXISTS contact_messages (
                id INT AUTO_INCREMENT PRIMARY KEY,
                name VARCHAR(255) NOT NULL,
                email VARCHAR(255) NOT NULL,
                subject VARCHAR(255) NOT NULL,
                message TEXT NOT NULL,
                created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
                status ENUM('new', 'read', 'replied') DEFAULT 'new'
            )";
        }

        $this->db->exec($query);
    }

    public function sendEmail($data) {
        if (!$this->validateEmail($data['email'])) {
            throw new Exception('Invalid email address');
        }

        // Store in database first
        $query = "INSERT INTO contact_messages (name, email, subject, message) 
                 VALUES (:name, :email, :subject, :message)";
        
        $stmt = $this->db->prepare($query);
        $stored = $stmt->execute([
            ':name' => $data['name'],
            ':email' => $data['email'],
            ':subject' => $data['subject'],
            ':message' => $data['message']
        ]);

        // Try sending via PHP mail() as primary (works on Namecheap shared hosting).
        // Namecheap's Exim REJECTS outbound mail whose From domain is not hosted
        // on the account (mail() returns false) — using the visitor's address as
        // From silently fails every send. Always send from an account-local
        // address and keep the visitor as Reply-To. The -f envelope sender matches
        // the From domain so DKIM/DMARC alignment can pass at the recipient.
        try {
            $to = $this->recipientEmail;
            $subject = '[Website Contact] ' . $data['subject'];
            $headers = "From: Yunus Emre Vurgun <" . $this->senderEmail . ">\r\n";
            $headers .= "Reply-To: " . $data['email'] . "\r\n";
            $headers .= "MIME-Version: 1.0\r\n";
            $headers .= "Content-Type: text/html; charset=UTF-8\r\n";

            $body = "
                <h2>New Contact Form Submission</h2>
                <p><strong>From:</strong> " . htmlspecialchars($data['name']) . " (" . htmlspecialchars($data['email']) . ")</p>
                <p><strong>Subject:</strong> " . htmlspecialchars($data['subject']) . "</p>
                <p><strong>Message:</strong></p>
                <p>" . nl2br(htmlspecialchars($data['message'])) . "</p>
            ";

            $mailSent = @mail($to, $subject, $body, $headers, '-f ' . $this->senderEmail);
            if (!$mailSent) {
                error_log("Contact mail() failed to send to {$to} (message still stored in contact_messages)");
            }
        } catch (\Throwable $e) {
            // mail() can be disabled on the host: that raises an Error, and the stored message must still count.
            error_log("mail() Error: " . $e->getMessage());
        }

        // If PHPMailer is not available, return database result
        if (!$this->useMailer) {
            return $stored;
        }

        // Also try sending via PHPMailer if available
        try {
            $mail = new \PHPMailer\PHPMailer\PHPMailer(true);

            // Server settings
            $mail->isSMTP();
            $mail->Host = $this->smtpHost;
            $mail->SMTPAuth = true;
            $mail->Username = $this->smtpUsername;
            $mail->Password = $this->smtpPassword;
            $mail->SMTPSecure = \PHPMailer\PHPMailer\PHPMailer::ENCRYPTION_SMTPS;
            $mail->Port = $this->smtpPort;

            // Recipients
            $mail->setFrom($this->smtpUsername, 'Website Contact Form');
            $mail->addAddress($this->recipientEmail);
            $mail->addReplyTo($data['email'], $data['name']);

            // Content
            $mail->isHTML(true);
            $mail->Subject = '[Website Contact] ' . $data['subject'];
            
            $mail->Body = "
                <h2>New Contact Form Submission</h2>
                <p><strong>From:</strong> " . htmlspecialchars($data['name']) . " (" . htmlspecialchars($data['email']) . ")</p>
                <p><strong>Subject:</strong> " . htmlspecialchars($data['subject']) . "</p>
                <p><strong>Message:</strong></p>
                <p>" . nl2br(htmlspecialchars($data['message'])) . "</p>
            ";

            $mail->AltBody = strip_tags(str_replace('<br>', "\n", $mail->Body));

            return $mail->send() && $stored;
        } catch (Exception $e) {
            error_log("Mailer Error: " . $e->getMessage());
            return $stored; // Return true if at least the database storage worked
        }
    }

    private function validateEmail($email) {
        return filter_var($email, FILTER_VALIDATE_EMAIL) && 
               preg_match('/@.+\./', $email);
    }

    public function getAllMessages() {
        $query = "SELECT * FROM contact_messages ORDER BY created_at DESC";
        $stmt = $this->db->prepare($query);
        $stmt->execute();
        return $stmt->fetchAll(PDO::FETCH_ASSOC);
    }

    /**
     * Message counts per status in one query: ['new' => n, 'read' => n, 'replied' => n].
     * A row with no status counts as 'new', the column's default. Works on MySQL and SQLite.
     */
    public function countByStatus(): array {
        $counts = ['new' => 0, 'read' => 0, 'replied' => 0];
        $query = "SELECT COALESCE(NULLIF(status, ''), 'new') AS message_status, COUNT(*) AS total
                  FROM contact_messages GROUP BY message_status";
        $stmt = $this->db->prepare($query);
        $stmt->execute();
        foreach ($stmt->fetchAll(PDO::FETCH_ASSOC) as $row) {
            $counts[(string)$row['message_status']] = (int)$row['total'];
        }
        return $counts;
    }

    public function markAsRead($id) {
        $query = "UPDATE contact_messages SET status = 'read' WHERE id = :id";
        $stmt = $this->db->prepare($query);
        return $stmt->execute([':id' => $id]);
    }

    public function markAsReplied($id) {
        $query = "UPDATE contact_messages SET status = 'replied' WHERE id = :id";
        $stmt = $this->db->prepare($query);
        return $stmt->execute([':id' => $id]);
    }
}