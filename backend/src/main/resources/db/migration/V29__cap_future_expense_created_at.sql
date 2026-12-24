UPDATE expense
SET created_at = now()
WHERE created_at > now();
