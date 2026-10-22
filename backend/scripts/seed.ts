import { query, closePool } from '../src/db';

export async function seedDatabase() {
  console.log('[Seed] Seeding sample data for local development...');
  try {
    // Check or create test user
    const userRes = await query(
      `INSERT INTO users (phone_number) 
       VALUES ('+919876543210') 
       ON CONFLICT (phone_number) DO UPDATE SET phone_number = EXCLUDED.phone_number 
       RETURNING id`
    );
    const userId = userRes.rows[0].id;

    // Remove existing seed loans for idempotence
    await query('DELETE FROM loans WHERE user_id = $1', [userId]);

    // Insert sample loans
    // 1. Pending upcoming loan
    await query(
      `INSERT INTO loans (user_id, friend_name, amount, due_date, status)
       VALUES ($1, 'Amit Sharma', 3500.00, CURRENT_DATE + INTERVAL '10 days', 'pending')`,
      [userId]
    );

    // 2. Overdue loan
    await query(
      `INSERT INTO loans (user_id, friend_name, amount, due_date, status)
       VALUES ($1, 'Priya Patel', 1500.00, CURRENT_DATE - INTERVAL '3 days', 'pending')`,
      [userId]
    );

    // 3. Repaid loan
    await query(
      `INSERT INTO loans (user_id, friend_name, amount, due_date, status, repaid_at)
       VALUES ($1, 'Rohan Verma', 2000.00, CURRENT_DATE - INTERVAL '15 days', 'repaid', NOW())`,
      [userId]
    );

    console.log('[Seed] Sample data successfully seeded for +919876543210');
  } catch (error) {
    console.error('[Seed] Error seeding database:', error);
    throw error;
  }
}

if (require.main === module) {
  seedDatabase()
    .then(() => closePool())
    .catch((err) => {
      console.error(err);
      process.exit(1);
    });
}
