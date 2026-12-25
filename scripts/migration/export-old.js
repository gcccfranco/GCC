const adminDb = require("../../src/lib/push/admin");
const { Parser } = require("json2csv");
const fs = require("fs");

admin.initializeApp({
  credential: admin.credential.cert(require("../../gcclouange-firebase-adminsdk-fbsvc-e9e4147449.json")),
});

const db = adminDb();

async function exportCollection(name) {
  const snapshot = await db.collection(name).get();
  const rows = snapshot.docs.map((doc) => {
    const data = doc.data();
    // Aplatir les types spéciaux
    for (const [k, v] of Object.entries(data)) {
      if (v && typeof v.toDate === "function") data[k] = v.toDate().toISOString(); // Timestamp
      else if (v && typeof v === "object") data[k] = JSON.stringify(v);            // map/array
    }
    return { id: doc.id, ...data };
  });

  const parser = new Parser({ fields: [...new Set(rows.flatMap(Object.keys))] });
  fs.writeFileSync(`data/${name}.csv`, parser.parse(rows), "utf8");
  console.log(`${rows.length} documents exportés vers ${name}.csv`);
}

exportCollection("users");