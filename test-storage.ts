import insforgeClient from "./src/lib/insforgeClient.js";

async function testStorage() {
  console.log("Listing buckets...");
  const { data: buckets, error } = await insforgeClient.storage.listBuckets();

  if (error) {
    console.error("Failed to list buckets:", error);
  } else {
    console.log(
      "Buckets:",
      buckets?.map((b) => b.name),
    );
  }
}

testStorage();
