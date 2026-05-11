-- Enable UUID generation
CREATE EXTENSION IF NOT EXISTS "uuid-ossp";

-- ENUM types
DO $$ BEGIN
  CREATE TYPE user_role AS ENUM ('voter', 'admin');
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;

DO $$ BEGIN
  CREATE TYPE election_status AS ENUM ('upcoming', 'active', 'ended');
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;

-- Voters table
CREATE TABLE IF NOT EXISTS voters (
  id               UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  national_id      VARCHAR(255) UNIQUE NOT NULL,
  full_name        VARCHAR(150) NOT NULL,
  email            VARCHAR(150) UNIQUE NOT NULL,
  password_hash    TEXT NOT NULL,
  wallet_address   VARCHAR(100),
  role             user_role DEFAULT 'voter',
  is_verified      BOOLEAN DEFAULT false,
  face_descriptor  TEXT,
  created_at       TIMESTAMP DEFAULT NOW(),
  updated_at       TIMESTAMP DEFAULT NOW()
);

-- Elections table
CREATE TABLE IF NOT EXISTS elections (
  id               UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  title            VARCHAR(200) NOT NULL,
  description      TEXT,
  start_time       TIMESTAMP NOT NULL,
  end_time         TIMESTAMP NOT NULL,
  status           election_status DEFAULT 'upcoming',
  contract_address VARCHAR(100),
  created_by       UUID REFERENCES voters(id),
  created_at       TIMESTAMP DEFAULT NOW(),
  updated_at       TIMESTAMP DEFAULT NOW()
);

-- Candidates table
CREATE TABLE IF NOT EXISTS candidates (
  id               UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  election_id      UUID REFERENCES elections(id) ON DELETE CASCADE,
  name             VARCHAR(150) NOT NULL,
  party            VARCHAR(100),
  symbol           VARCHAR(50),
  created_at       TIMESTAMP DEFAULT NOW()
);

-- Voter-Election tracking (prevents double voting)
CREATE TABLE IF NOT EXISTS voter_elections (
  id               UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  voter_id         UUID REFERENCES voters(id),
  election_id      UUID REFERENCES elections(id),
  has_voted        BOOLEAN DEFAULT false,
  voted_at         TIMESTAMP,
  tx_hash          VARCHAR(100),
  UNIQUE(voter_id, election_id)
);

-- Indexes for performance
CREATE INDEX IF NOT EXISTS idx_voters_email ON voters(email);
CREATE INDEX IF NOT EXISTS idx_voters_national_id ON voters(national_id);
CREATE INDEX IF NOT EXISTS idx_elections_status ON elections(status);
CREATE INDEX IF NOT EXISTS idx_candidates_election ON candidates(election_id);
CREATE INDEX IF NOT EXISTS idx_voter_elections_voter ON voter_elections(voter_id);