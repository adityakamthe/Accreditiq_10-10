'use strict';

const path = require('path');
require('dotenv').config();
require('dotenv').config({ path: path.resolve(__dirname, '../../../.env') });
const pool = require('./pool');

async function clearDemoData() {
  console.log('🧹 Clearing demo data and resetting scores to baseline 0%...');

  const client = await pool.core.connect();
  try {
    await client.query('BEGIN');

    // 1. Reset all criterion responses
    const resCrit = await client.query(`
      UPDATE criterion_responses
      SET scored_marks = 0,
          completion_pct = 0,
          status = 'not_started',
          response_text = NULL,
          word_count = 0
    `);
    console.log(`✅ Reset ${resCrit.rowCount} criterion_responses rows to 0 marks & 'not_started'`);

    // 2. Reset sar_cycles status to 'draft'
    const resCycles = await client.query(`
      UPDATE sar_cycles
      SET status = 'draft'
    `);
    console.log(`✅ Reset ${resCycles.rowCount} sar_cycles rows to 'draft' status`);

    // 3. Clear any demo tasks
    const resTasks = await client.query('DELETE FROM tasks');
    console.log(`✅ Removed ${resTasks.rowCount} demo tasks`);

    await client.query('COMMIT');
    console.log('\n✨ Database successfully reset to pristine 0% readiness state!\n');
  } catch (err) {
    await client.query('ROLLBACK');
    console.error('Error clearing demo data:', err);
    throw err;
  } finally {
    client.release();
  }
}

clearDemoData().then(() => {
  process.exit(0);
}).catch(() => {
  process.exit(1);
});
