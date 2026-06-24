const sqlite3 = require('sqlite3').verbose();
const path = require('path');

const dbPath = path.resolve(__dirname, 'dishes.db');

const args = process.argv.slice(2);
if (args.length < 2) {
  console.log("Usage: node direct-toggle.js <dishId> <true|false>");
  process.exit(1);
}

const dishId = parseInt(args[0], 10);
const statusStr = args[1].toLowerCase();

if (isNaN(dishId)) {
  console.error("Error: dishId must be an integer.");
  process.exit(1);
}

if (statusStr !== 'true' && statusStr !== 'false') {
  console.error("Error: isPublished status must be 'true' or 'false'.");
  process.exit(1);
}

const isPublished = statusStr === 'true' ? 1 : 0;

const db = new sqlite3.Database(dbPath, (err) => {
  if (err) {
    console.error('Error opening database:', err.message);
    process.exit(1);
  }
});

db.serialize(() => {
  // Check if dish exists
  db.get("SELECT dishName, isPublished FROM dishes WHERE dishId = ?", [dishId], (err, row) => {
    if (err) {
      console.error("Error checking dish:", err.message);
      db.close();
      process.exit(1);
    }
    
    if (!row) {
      console.error(`Error: Dish with ID ${dishId} not found in the database.`);
      db.close();
      process.exit(1);
    }

    db.run("UPDATE dishes SET isPublished = ? WHERE dishId = ?", [isPublished, dishId], function(err) {
      if (err) {
        console.error("Error updating database:", err.message);
        db.close();
        process.exit(1);
      }
      
      console.log(`\n=== DIRECT DATABASE UPDATE SUCCESS ===`);
      console.log(`Dish: "${row.dishName}" (ID: ${dishId})`);
      console.log(`Previous Status: ${row.isPublished === 1 ? 'Published' : 'Draft'}`);
      console.log(`New Status:      ${isPublished === 1 ? 'Published' : 'Draft'}`);
      console.log(`======================================\n`);
      
      db.close();
    });
  });
});
