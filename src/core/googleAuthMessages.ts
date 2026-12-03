/** User-facing diagnostics for Google Identity / Firebase sign-in. */
export function googleAuthResponseMessage(status: string, operation = "sign-in"): string {
  if (status === "cancelled") {
    return operation === "reauthentication"
      ? "Google re-authentication was closed before it finished. No account data was deleted. Please try again."
      : "Google account selection was closed before sign-in finished. Please try again.";
  }
  if (status === "noSavedCredentialFound") {
    return "Google did not return an account credential. Choose a Google account and try again.";
  }
  return `Google ${operation} did not complete (status: ${status}). This is not confirmed as a user cancellation. If it keeps happening, verify the Firebase Google provider, Android package name, signing SHA-1 and Web OAuth client ID.`;
}

type GoogleErrorLike = { code?: unknown; message?: unknown };

export function googleAuthErrorMessage(error: unknown): string {
  const candidate = error && typeof error === "object" ? error as GoogleErrorLike : null;
  const code = typeof candidate?.code === "string" ? candidate.code : "";
  const detail = typeof candidate?.message === "string" ? candidate.message : "";

  switch (code) {
    case "DEVELOPER_ERROR":
      return "Google rejected the app's OAuth configuration. Verify the Android package name, the signing certificate SHA-1 and the Web OAuth client ID in Firebase / Google Cloud.";
    case "PLAY_SERVICES_NOT_AVAILABLE":
      return "Google Play services is unavailable or out of date on this device. Update Google Play services and try again.";
    case "ONE_TAP_START_FAILED":
      return "Google sign-in could not start. Check the network connection and Google Play services, then try again.";
    case "IN_PROGRESS":
      return "A Google sign-in request is already active. Close the open Google prompt and try again.";
    case "SIGN_IN_CANCELLED":
      return "Google sign-in was closed before it finished. Please try again.";
    default:
      if (detail) return detail;
      if (error instanceof Error) return error.message;
      return "Google sign-in could not be completed. Please try again.";
  }
}
