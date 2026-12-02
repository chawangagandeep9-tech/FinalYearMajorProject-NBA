-- Add draft to status_type enum
ALTER TYPE status_type ADD VALUE IF NOT EXISTS 'draft';