/**
 * KBOT — Google Form → Webhook bridge
 *
 * HOW TO USE:
 * 1. Open your Google Form
 * 2. Click the three-dot menu (⋮) → "Script editor"
 * 3. Paste this entire file, replacing any existing code
 * 4. Update WEBHOOK_URL and WEBHOOK_SECRET below
 * 5. Update FIELD_MAP keys to match your exact Google Form question titles
 * 6. Click the clock icon (Triggers) → Add Trigger
 *    - Function: onFormSubmit
 *    - Event source: From form
 *    - Event type: On form submit
 * 7. Save and authorize when prompted
 *
 * Test: Submit a dummy form entry, then check
 *   View → Logs (or Executions) to confirm "Webhook sent OK"
 */

var WEBHOOK_URL    = "https://YOUR-APP.vercel.app/api/webhook";
var WEBHOOK_SECRET = "YOUR_WEBHOOK_SECRET_HERE";  // must match WEBHOOK_SECRET env var in Vercel

/**
 * Map your exact Google Form question titles (case-sensitive) to the
 * field names the API expects.
 *
 * Adjust the keys below to match your own enquiry form's question titles.
 */
var FIELD_MAP = {
  "Student Name":   "child_name",
  "Surname":        "child_surname",
  "Date of Birth":  "child_dob",
  "School Grade":   "child_grade",
  "Subject":        "subject",
  "Parent Name":    "parent_name",
  "Phone Number":   "phone",
  "Residing Area":  "area",
  "Source":         "source"
};

function onFormSubmit(e) {
  var itemResponses = e.response.getItemResponses();

  var data = {};
  for (var i = 0; i < itemResponses.length; i++) {
    var title = itemResponses[i].getItem().getTitle();
    var value = itemResponses[i].getResponse();
    if (FIELD_MAP[title]) {
      data[FIELD_MAP[title]] = String(value).trim();
    }
  }

  var options = {
    method:           "post",
    contentType:      "application/json",
    headers:          { "x-webhook-secret": WEBHOOK_SECRET },
    payload:          JSON.stringify(data),
    muteHttpExceptions: true
  };

  var response = UrlFetchApp.fetch(WEBHOOK_URL, options);
  var code     = response.getResponseCode();
  var body     = response.getContentText();

  if (code === 200) {
    Logger.log("Webhook sent OK: " + body);
  } else {
    Logger.log("Webhook ERROR " + code + ": " + body);
  }
}
