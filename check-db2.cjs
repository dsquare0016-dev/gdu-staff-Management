const fs = require('fs');
const dotenv = require('dotenv');
const envConfig = dotenv.parse(fs.readFileSync('.env'));

async function run() {
  const url = `${envConfig.VITE_INSFORGE_URL}/rest/v1/staff?staff_id=ilike.*GDU003*`;
  const res = await fetch(url, {
    headers: {
      'apikey': envConfig.VITE_INSFORGE_ANON_KEY,
      'Authorization': `Bearer ${envConfig.VITE_INSFORGE_ANON_KEY}`
    }
  });
  const data = await res.json();
  console.log("Staff table query:", JSON.stringify(data, null, 2));
}

run();
