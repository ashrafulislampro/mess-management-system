const nf = new Intl.NumberFormat("en-IN", { maximumFractionDigits: 2 });

export const money = (n: number) => `৳${nf.format(n)}`;

// +৳500 / −৳200 (ব্যালেন্স দেখানোর জন্য)
export const signedMoney = (n: number) =>
  n === 0 ? "৳0" : `${n > 0 ? "+" : "−"}৳${nf.format(Math.abs(n))}`;
