import {googleAuthErrorMessage, googleAuthResponseMessage} from "./googleAuthMessages";

describe("Google sign-in feedback",()=>{
  it("describes an explicitly closed picker as a cancellation",()=>{
    expect(googleAuthResponseMessage("cancelled")).toContain("closed");
    expect(googleAuthResponseMessage("cancelled")).not.toContain("OAuth configuration");
  });

  it("does not label an unexpected response as user cancellation",()=>{
    const message=googleAuthResponseMessage("unexpected-status");
    expect(message).toContain("not confirmed as a user cancellation");
    expect(message).toContain("signing SHA-1");
  });

  it("gives Android OAuth configuration failures a useful explanation",()=>{
    expect(googleAuthErrorMessage({code:"DEVELOPER_ERROR",message:"internal"})).toContain("signing certificate SHA-1");
  });

  it("preserves useful native error details when no mapping exists",()=>{
    expect(googleAuthErrorMessage(new Error("Network request failed"))).toBe("Network request failed");
  });

  it("never reports deletion as successful when re-authentication is closed",()=>{
    expect(googleAuthResponseMessage("cancelled","reauthentication")).toContain("No account data was deleted");
  });
});
