/*
# Add trial_started_at to profiles

## Changes
1. Modified Tables
   - `profiles`: added `trial_started_at` (timestamptz, nullable) to track
     when the user's free trial began. Used by the profile page to display
     remaining trial days.
2. Security
   - No policy changes — column is readable/writable by the owner via
     existing profile policies.

## Notes
1. The column is nullable so existing profiles are unaffected.
2. New signups will get trial_started_at set to now() via the frontend.
*/

ALTER TABLE profiles ADD COLUMN IF NOT EXISTS trial_started_at timestamptz;
