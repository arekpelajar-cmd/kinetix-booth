export function hasDismissedHint(key: string): boolean {
  try {
    return window.localStorage.getItem(key) === "1";
  } catch (error) {
    console.warn("Status petunjuk tidak dapat dibaca dari penyimpanan lokal:", error);
    return false;
  }
}

export function saveDismissedHint(key: string) {
  try {
    window.localStorage.setItem(key, "1");
  } catch (error) {
    console.warn("Status petunjuk tidak dapat disimpan di penyimpanan lokal:", error);
  }
}
