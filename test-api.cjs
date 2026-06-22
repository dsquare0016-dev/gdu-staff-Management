async function testApiEmail() {
  const resp = await fetch("http://localhost:8081/api/email", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      to: "test@example.com",
      subject: "Test API Email",
      html: "<p>API Test</p>",
    }),
  });
  const text = await resp.text();
  console.log("Status:", resp.status);
  console.log("Response:", text);
}
testApiEmail().catch(console.error);
