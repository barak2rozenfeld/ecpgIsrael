/** The same cancellation wording on the terms, refunds and cancel pages. */
export default function CancellationRule() {
  return (
    <>
      <p>
        <strong>ביטול המנוי חל מהחיוב הבא.</strong> החיוב על החודש הנוכחי, שכבר בוצע, לא
        מבוטל, והגישה נשארת פתוחה עד סוף אותו חודש. החודש נספר מיום ההצטרפות למנוי. אחרי
        הביטול לא יהיה חיוב נוסף.
      </p>
      <p>
        לדוגמה: מי שהצטרפו ב־5 בינואר וביטלו ב־20 בינואר, הגישה שלהם נשארת עד 5
        בפברואר, ואז לא מחויבים שוב.
      </p>
    </>
  );
}
