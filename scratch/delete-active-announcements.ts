import insforgeClient from "../src/lib/insforgeClient.js";

async function deleteActiveAnnouncements() {
  console.log("Querying announcements...");
  const { data: before, error: queryError } = await insforgeClient.database
    .from("announcements")
    .select("id, title, published");

  if (queryError) {
    console.error("Failed to query announcements:", queryError);
    return;
  }
  console.log("Current announcements:", before);

  console.log("Deleting active announcements (published = true)...");
  const { data, error } = await insforgeClient.database
    .from("announcements")
    .delete()
    .eq("published", true);

  if (error) {
    console.error("Failed to delete active announcements:", error);
  } else {
    console.log("Successfully deleted active announcements!");
    const { data: after } = await insforgeClient.database
      .from("announcements")
      .select("id, title, published");
    console.log("Remaining announcements:", after);
  }
}

deleteActiveAnnouncements();
