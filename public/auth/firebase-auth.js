import { getFirebaseModule } from "./firebase-app.js";
import { firebaseConfig } from "./firebase-config.js";
import { withAdminStatus } from "../admin/admin-config.js";

const DEFAULT_PROFILE_PHOTO_URL = "avatar.svg";

let firebaseAuthPromise;
let phoneRecaptchaVerifier;
let phoneConfirmationResult;

async function getFirebaseAuth() {
  if (!firebaseAuthPromise) {
    firebaseAuthPromise = getFirebaseModule("firebase-auth")
      .then(async ({ app, sdk }) => {
        const auth = sdk.getAuth(app);
        // Ensure persistence is set BEFORE any sign-in actions.
        await sdk.setPersistence(auth, sdk.browserLocalPersistence);
        return { auth, sdk };
      });
  }
  return firebaseAuthPromise;
}

async function toProfile(user, { forceRefresh = false } = {}) {
  if (!user) return null;
  const token = await user.getIdTokenResult(forceRefresh);
  const emailVerified = token.claims.email_verified === true || Boolean(user.emailVerified);
  return withAdminStatus(Object.freeze({
    uid: user.uid,
    name: user.displayName || user.email || "متعلّم",
    email: user.email || "",
    emailVerified,
    photoUrl: user.photoURL || "",
    phoneNumber: user.phoneNumber || "",
    providerId: user.isAnonymous ? "anonymous" : user.providerData[0]?.providerId || "",
    isAnonymous: Boolean(user.isAnonymous),
    serverAdmin: false,
    isAdmin: false,
    createdAt: user.metadata.creationTime || null,
    lastSignInAt: user.metadata.lastSignInTime || null
  }));
}

export async function observeAuthState(onProfileChange, onError) {
  const { auth, sdk } = await getFirebaseAuth();
  return sdk.onAuthStateChanged(auth, (user) => {
    if (!user) {
      onProfileChange(null);
      return;
    }
    void toProfile(user)
      .then((profile) => {
        if (auth.currentUser?.uid === user.uid) onProfileChange(profile);
      })
      .catch(onError);
  }, onError);
}

// --- Auth Actions ---

export async function signInWithGoogle() {
  const { auth, sdk } = await getFirebaseAuth();
  const provider = new sdk.GoogleAuthProvider();
  provider.setCustomParameters({ prompt: "select_account" });
  return sdk.signInWithRedirect(auth, provider);
}

export async function handleRedirectResult() {
  const { auth, sdk } = await getFirebaseAuth();
  try {
    const result = await sdk.getRedirectResult(auth);
    if (result) {
      console.log("Redirect login successful:", result.user.email);
    }
  } catch (error) {
    console.error("Redirect login error:", error);
    throw error; // Propagate to allow UI to show error
  }
}

export async function signOut() {
  const { auth, sdk } = await getFirebaseAuth();
  return sdk.signOut(auth);
}

// --- Other helpers preserved for completeness ---
export async function refreshCurrentProfile(forceRefresh = true) {
  const { auth } = await getFirebaseAuth();
  const user = auth.currentUser;
  if (!user) return null;
  if (forceRefresh) {
    try {
      await user.reload();
    } catch (error) {}
  }
  return toProfile(user, { forceRefresh });
}

// ... (rest of the helper functions from original file if needed, truncated for brevity)
