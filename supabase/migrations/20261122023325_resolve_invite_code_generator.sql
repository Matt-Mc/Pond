CREATE OR REPLACE FUNCTION public.generate_invite_code(target_user_id uuid)
 RETURNS text
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
DECLARE
    new_code text;
    max_attempts integer := 100;
    attempt integer := 0;
    code_exists boolean;
BEGIN
    IF auth.uid() IS NULL OR auth.uid() <> target_user_id THEN
        RAISE EXCEPTION 'Unauthorized invite code generation';
    END IF;

    WHILE attempt < max_attempts LOOP
        attempt := attempt + 1;
        new_code := upper(substring(encode(extensions.gen_random_bytes(4), 'hex'), 1, 8));
        new_code := overlay(new_code placing chr(65 + (ascii(substr(new_code, 1, 1)) % 26)) FROM 1 FOR 1);
        new_code := overlay(new_code placing chr(65 + (ascii(substr(new_code, 2, 1)) % 26)) FROM 2 FOR 1);
        new_code := overlay(new_code placing chr(65 + (ascii(substr(new_code, 3, 1)) % 26)) FROM 3 FOR 1);
        new_code := overlay(new_code placing chr(65 + (ascii(substr(new_code, 4, 1)) % 26)) FROM 4 FOR 1);

        SELECT EXISTS(SELECT 1 FROM public.invite_codes WHERE code = new_code)
        INTO code_exists;

        IF NOT code_exists THEN
            RETURN new_code;
        END IF;
    END LOOP;

    RAISE EXCEPTION 'Failed to generate unique invite code after % attempts', max_attempts;
END;
$function$;
