DO $$
DECLARE
    voter_record UUID;
    voter_name VARCHAR;
    voter_email VARCHAR;
    voter_nid VARCHAR;
    voter_role user_role := 'voter';
    has_voted_val BOOLEAN;
    is_eligible_val BOOLEAN;
    election_id UUID := '15a4102f-35f2-445e-a013-2b3d3664deb4';
BEGIN
    FOR i IN 1..20 LOOP
        voter_name := 'Mock Voter ' || i;
        voter_email := 'voter' || i || '@example.com';
        voter_nid := 'NID-MOCK-' || LPAD(i::text, 4, '0');
        
        -- Insert voter
        INSERT INTO voters (national_id, full_name, email, password_hash, role)
        VALUES (voter_nid, voter_name, voter_email, 'mock_hash', voter_role)
        RETURNING id INTO voter_record;

        -- Randomly decide eligibility (80% eligible)
        is_eligible_val := random() < 0.8;
        
        IF is_eligible_val THEN
            -- Randomly decide if they voted (50% of eligible have voted)
            has_voted_val := random() < 0.5;
            
            INSERT INTO voter_elections (voter_id, election_id, has_voted)
            VALUES (voter_record, election_id, has_voted_val);
        END IF;
    END LOOP;
END $$;
