const sqlite3 = require('sqlite3').verbose();
const path = require('path');
const fs = require('fs');

const dbPath = path.resolve(__dirname, 'dishes.db');

const db = new sqlite3.Database(dbPath, (err) => {
  if (err) {
    console.error('Error opening database:', err.message);
  } else {
    console.log('Connected to the SQLite database.');
  }
});

function initDb() {
  return new Promise((resolve, reject) => {
    db.serialize(() => {
      db.run(`
        CREATE TABLE IF NOT EXISTS dishes (
          dishId INTEGER PRIMARY KEY AUTOINCREMENT,
          dishName TEXT NOT NULL,
          imageUrl TEXT NOT NULL,
          isPublished INTEGER NOT NULL DEFAULT 0
        )
      `, (err) => {
        if (err) {
          console.error("Error creating table:", err.message);
          return reject(err);
        }

        // Check if database is empty
        db.get("SELECT COUNT(*) as count FROM dishes", (err, row) => {
          if (err) {
            console.error("Error checking table count:", err.message);
            return reject(err);
          }

          if (row.count === 0) {
            console.log("Seeding dishes database with initial data...");
            const stmt = db.prepare("INSERT INTO dishes (dishName, imageUrl, isPublished) VALUES (?, ?, ?)");
            
            const seedData = [
              { name: "Sweet Potato Fries", image: "/images/sweet_potato_fries.png", published: 1 },
              { name: "Paneer Tikka", image: "/images/paneer_tikka.png", published: 0 },
              { name: "Margherita Pizza", image: "/images/margherita_pizza.png", published: 1 },
              { name: "Chocolate Lava Cake", image: "/images/chocolate_lava_cake.png", published: 0 },
              { name: "Chicken Biryani", image: "/images/chicken_biryani.png", published: 1 }
            ];

            for (const item of seedData) {
              stmt.run(item.name, item.image, item.published);
            }

            stmt.finalize((err) => {
              if (err) {
                console.error("Error finalizing seeding statement:", err.message);
                return reject(err);
              }
              console.log("Seeding completed successfully.");
              resolve(db);
            });
          } else {
            console.log("Database already exists and contains data.");
            resolve(db);
          }
        });
      });
    });
  });
}

module.exports = {
  db,
  initDb
};
