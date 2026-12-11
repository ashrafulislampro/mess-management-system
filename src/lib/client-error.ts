// server action ব্যর্থ হলে (যেমন ডাটাবেস টেবিল নেই) পেজ ভেঙে না গিয়ে এই বার্তা দেখাবে
export function actionErrorMessage(e: unknown) {
  const detail = e instanceof Error && e.message ? `: ${e.message}` : "";
  return `সার্ভারে সমস্যা হয়েছে${detail}। টার্মিনালের এরর মেসেজ দেখুন।`;
}
