import { collection } from "../config/mongo-store.js";

const fields = [
  "school_name",
  "logo_url",
  "address",
  "phone",
  "email",
  "motto",
  "mission",
  "academic_year",
  "academic_year_start",
  "academic_year_end",
  "website_url",
];

function cleanValue(value) {
  if (value === undefined || value === null || value === "") return null;
  return String(value).trim() || null;
}

function isValidUrl(value) {
  if (!value) return true;
  try {
    const url = new URL(value);
    return url.protocol === "http:" || url.protocol === "https:";
  } catch {
    return false;
  }
}

function isValidDate(value) {
  if (!value) return true;
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const date = new Date(`${value}T00:00:00.000Z`);
  return !Number.isNaN(date.getTime()) && date.toISOString().slice(0, 10) === value;
}

function publicSettings(document) {
  return Object.fromEntries(fields.map((field) => [field, document?.[field] ?? null]));
}

export async function getSchoolSettings(_req, res, next) {
  try {
    const settings = await collection("school_settings").findOne({ id: 1 });
    return res.json({ settings: publicSettings(settings) });
  } catch (error) {
    return next(error);
  }
}

export async function updateSchoolSettings(req, res, next) {
  const settings = Object.fromEntries(
    fields.map((field) => [field, cleanValue(req.body?.[field])]),
  );

  if (!settings.school_name || settings.school_name.length > 200) {
    return res
      .status(400)
      .json({ message: "School name is required and must be 200 characters or fewer." });
  }
  if (
    settings.logo_url?.length > 1000 ||
    settings.address?.length > 2000 ||
    settings.phone?.length > 50 ||
    settings.email?.length > 255 ||
    settings.motto?.length > 500 ||
    settings.mission?.length > 5000 ||
    settings.academic_year?.length > 100 ||
    settings.website_url?.length > 500
  ) {
    return res.status(400).json({ message: "One or more fields exceed the allowed length." });
  }
  if (settings.email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(settings.email)) {
    return res.status(400).json({ message: "Enter a valid school email address." });
  }
  if (!isValidUrl(settings.logo_url) || !isValidUrl(settings.website_url)) {
    return res
      .status(400)
      .json({ message: "Logo and website links must use a valid http or https URL." });
  }
  if (!isValidDate(settings.academic_year_start) || !isValidDate(settings.academic_year_end)) {
    return res.status(400).json({ message: "Academic year dates must be valid dates." });
  }
  if (
    settings.academic_year_start &&
    settings.academic_year_end &&
    settings.academic_year_start > settings.academic_year_end
  ) {
    return res
      .status(400)
      .json({ message: "Academic year end must be on or after its start date." });
  }

  try {
    await collection("school_settings").updateOne(
      { id: 1 },
      {
        $set: { ...settings, updated_at: new Date() },
        $setOnInsert: { _id: 1, id: 1, created_at: new Date() },
      },
      { upsert: true },
    );
    return res.json({ settings, message: "School information saved." });
  } catch (error) {
    return next(error);
  }
}
