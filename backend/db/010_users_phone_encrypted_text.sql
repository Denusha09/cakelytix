-- Migration 010: encrypted phone numbers are longer than plaintext mobile numbers.
ALTER TABLE users ALTER COLUMN phone TYPE TEXT;
