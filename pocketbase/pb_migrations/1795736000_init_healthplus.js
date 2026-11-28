/// <reference path="../pb_data/types.d.ts" />
// HealthPlus schema: custom fields on `users` + Appointments + ChatMessages.
// All rules are null (superuser-only): the Express backend logs in as a PocketBase superuser.
// Keep PocketBase bound to 127.0.0.1 anyway.
migrate((app) => {
  // ---- users: add custom fields, open rules
  const users = app.findCollectionByNameOrId("users");
  const add = (f) => { if (!users.fields.getByName(f.name)) users.fields.add(f); };

  add(new TextField({ name: "username" }));
  add(new TextField({ name: "full_name" }));
  add(new SelectField({ name: "role", maxSelect: 1, values: ["admin", "patient", "doctor"] }));
  add(new BoolField({ name: "active" }));
  add(new TextField({ name: "contact_number" }));
  add(new TextField({ name: "specialization" }));
  add(new DateField({ name: "emailTokenExpiresAt" }));
  add(new TextField({ name: "hashedRandomToken" }));
  add(new TextField({ name: "imageUrl" }));

  users.listRule = null;
  users.viewRule = null;
  users.createRule = null;
  users.updateRule = null;
  users.deleteRule = null;
  app.save(users);

  // ---- Appointments
  app.save(new Collection({
    type: "base",
    name: "Appointments",
    listRule: null, viewRule: null, createRule: null, updateRule: null, deleteRule: null,
    fields: [
      { type: "date", name: "appointment_date" },
      { type: "text", name: "status" },
      { type: "text", name: "doctor_id" },
      { type: "text", name: "patient_id" },
      { type: "text", name: "notes" },
      { type: "text", name: "consultation_type" },
      { type: "date", name: "created_at" },
    ],
  }));

  // ---- ChatMessages
  app.save(new Collection({
    type: "base",
    name: "ChatMessages",
    listRule: null, viewRule: null, createRule: null, updateRule: null, deleteRule: null,
    fields: [
      { type: "text", name: "sender_id" },
      { type: "text", name: "text" },
      { type: "text", name: "room" },
      { type: "date", name: "time" },
    ],
  }));
}, (app) => {
  for (const name of ["ChatMessages", "Appointments"]) {
    try { app.delete(app.findCollectionByNameOrId(name)); } catch (_) {}
  }
  try {
    const users = app.findCollectionByNameOrId("users");
    for (const n of ["username","full_name","role","active","contact_number","specialization","emailTokenExpiresAt","hashedRandomToken","imageUrl"]) {
      users.fields.removeByName(n);
    }
    app.save(users);
  } catch (_) {}
});
