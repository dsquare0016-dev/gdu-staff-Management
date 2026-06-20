const fs = require('fs');
const dotenv = require('dotenv');
const envConfig = dotenv.parse(fs.readFileSync('.env'));

async function testEmail() {
  const apiKey = envConfig.RESEND_API_KEY;
  const fromEmail = envConfig.FROM_EMAIL || 'onboarding@resend.dev';
  console.log('Sending from:', fromEmail);

  const resp = await fetch('https://api.resend.com/emails', {
    method: 'POST',
    headers: {
      Authorization: 'Bearer ' + apiKey,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      from: 'GDU Portal <' + fromEmail + '>',
      to: 'test@example.com',
      subject: 'Test Email',
      html: '<p>Test</p>',
    }),
  });
  const result = await resp.json();
  console.log('Status:', resp.status);
  console.log('Response:', JSON.stringify(result, null, 2));
}
testEmail().catch(console.error);
