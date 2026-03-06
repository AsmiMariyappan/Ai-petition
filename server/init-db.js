import pool from './db.js';

async function initDB() {
    const client = await pool.connect();
    try {
        console.log('Creating users table...');
        await client.query(`
      CREATE TABLE IF NOT EXISTS users (
        id SERIAL PRIMARY KEY,
        name VARCHAR(255) NOT NULL,
        email VARCHAR(255) UNIQUE NOT NULL,
        password VARCHAR(255) NOT NULL,
        role VARCHAR(50) DEFAULT 'citizen',
        language_pref VARCHAR(10) DEFAULT 'en',
        created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
      )
    `);
        console.log('Users table created successfully');

        console.log('Creating petitions table...');
        await client.query(`
      CREATE TABLE IF NOT EXISTS petitions (
        id SERIAL PRIMARY KEY,
        title VARCHAR(255) NOT NULL,
        description TEXT NOT NULL,
        department VARCHAR(100) NOT NULL,
        status VARCHAR(50) DEFAULT 'submitted',
        urgency VARCHAR(50) DEFAULT 'medium',
        citizen_id INTEGER REFERENCES users(id),
        location_lat DOUBLE PRECISION,
        location_lng DOUBLE PRECISION,
        address TEXT,
        created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
        updated_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
        sla_deadline TIMESTAMP WITH TIME ZONE,
        assigned_officer_id INTEGER REFERENCES users(id)
      )
    `);
        console.log('Petitions table created successfully');

        console.log('Database initialization complete.');
    } catch (error) {
        console.error('Error initializing database:', error);
    } finally {
        client.release();
        process.exit();
    }
}

initDB();
