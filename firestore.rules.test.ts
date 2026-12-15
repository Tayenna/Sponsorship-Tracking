/**
 * Security Rules Verification Suite (Dirty Dozen Adversarial Payloads)
 * Requires Firebase Emulator + @firebase/rules-unit-testing to execute locally.
 */
import {
  assertFails,
  assertSucceeds,
  initializeTestEnvironment,
  type RulesTestEnvironment,
} from "@firebase/rules-unit-testing";
import { readFileSync } from "node:fs";
import { doc, getDoc, getDocs, collection, setDoc, updateDoc, serverTimestamp, query, where, limit } from "firebase/firestore";

let testEnv: RulesTestEnvironment;

export async function runDirtyDozenSuite() {
  testEnv = await initializeTestEnvironment({
    projectId: "ai-studio-applet-webapp-70d2b",
    firestore: {
      rules: readFileSync("firestore.rules", "utf8"),
    },
  });

  const alice = testEnv.authenticatedContext("user-alice", {
    email: "alice@example.com",
    email_verified: true,
  });
  const bob = testEnv.authenticatedContext("user-bob", {
    email: "bob@example.com",
    email_verified: true,
  });
  const unverified = testEnv.authenticatedContext("user-unverified", {
    email: "nurdayana@tv3.com.my",
    email_verified: false,
  });
  const anon = testEnv.unauthenticatedContext();

  await testEnv.withSecurityRulesDisabled(async (ctx) => {
    const db = ctx.firestore();
    await setDoc(doc(db, "memos", "memo-alice-1"), {
      id: "memo-alice-1",
      ownerId: "user-alice",
      kodMemo: "OMNIA/2026/01",
      klien: "TNG Digital Sdn Bhd",
      salesPerson: "NAUFAL",
      tempohKempen: "01 Jun 2026 - 30 Jun 2026",
      displayTempohSiaran: "01 Jun 2026 - 30 Jun 2026",
      filename: "SM_TNG.pdf",
      memoYear: 2026,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    await setDoc(doc(db, "tvBenefits", "ben-alice-1"), {
      id: "ben-alice-1",
      ownerId: "user-alice",
      memoId: "memo-alice-1",
      programme: "Buletin Utama (TV3)",
      deliverable: "1 min Branded Capsule",
      period: "01/06/2026 - 30/06/2026",
      mediaValue: 72000,
      tvInvestment: 35000,
      status: "Completed",
      actualAirDate: "15/06/2026",
      unitsCompleted: 1,
      unitsTotal: 1,
      unitLabel: "Capsules Aired",
      notes: "Done",
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
  });

  // 1. Unauthenticated read rejected
  await assertFails(getDoc(doc(anon.firestore(), "memos", "memo-alice-1")));

  // 2. Unverified admin email spoof rejected
  await assertFails(
    setDoc(doc(unverified.firestore(), "memos", "memo-spoof"), {
      id: "memo-spoof",
      ownerId: "user-unverified",
      kodMemo: "SPOOF/01",
      klien: "Spoof Client",
      salesPerson: "",
      tempohKempen: "",
      displayTempohSiaran: "",
      filename: "",
      memoYear: 2026,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    })
  );

  // 3. Cross-user read rejected
  await assertFails(getDoc(doc(bob.firestore(), "memos", "memo-alice-1")));

  // 4. Unfiltered list query rejected
  await assertFails(getDocs(query(collection(bob.firestore(), "memos"), limit(20))));

  // 5. Privilege escalation on users collection rejected
  await assertFails(
    setDoc(doc(bob.firestore(), "users", "user-bob"), {
      uid: "user-bob",
      email: "bob@example.com",
      displayName: "Bob",
      photoURL: "",
      role: "admin",
      seededSampleData: false,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    })
  );

  // 6. Owner hijacking rejected
  await assertFails(
    setDoc(doc(bob.firestore(), "memos", "memo-hijack"), {
      id: "memo-hijack",
      ownerId: "user-alice",
      kodMemo: "HIJACK/01",
      klien: "Hijack",
      salesPerson: "",
      tempohKempen: "",
      displayTempohSiaran: "",
      filename: "",
      memoYear: 2026,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    })
  );

  // 7. Parent spoofing on tvBenefits rejected
  await assertFails(
    setDoc(doc(bob.firestore(), "tvBenefits", "ben-orphan"), {
      id: "ben-orphan",
      ownerId: "user-bob",
      memoId: "memo-alice-1",
      programme: "Buletin Utama (TV3)",
      deliverable: "Spoofed Benefit",
      period: "",
      mediaValue: 1000,
      tvInvestment: 500,
      status: "Not Aired",
      actualAirDate: "-",
      unitsCompleted: 0,
      unitsTotal: 1,
      unitLabel: "Slots Aired",
      notes: "",
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    })
  );

  // 8. Backdated timestamp rejected
  await assertFails(
    setDoc(doc(alice.firestore(), "memos", "memo-backdated"), {
      id: "memo-backdated",
      ownerId: "user-alice",
      kodMemo: "BACK/01",
      klien: "Backdated",
      salesPerson: "",
      tempohKempen: "",
      displayTempohSiaran: "",
      filename: "",
      memoYear: 2026,
      createdAt: new Date("2020-01-01"),
      updatedAt: serverTimestamp(),
    })
  );

  // 9. Invalid status enum & terminal Completed lock rejected
  await assertFails(
    updateDoc(doc(alice.firestore(), "tvBenefits", "ben-alice-1"), {
      status: "In Progress",
      updatedAt: serverTimestamp(),
    })
  );

  // 10. Negative investment / unitsCompleted > unitsTotal rejected
  await assertFails(
    setDoc(doc(alice.firestore(), "tvBenefits", "ben-neg"), {
      id: "ben-neg",
      ownerId: "user-alice",
      memoId: "memo-alice-1",
      programme: "Buletin Utama (TV3)",
      deliverable: "Invalid",
      period: "",
      mediaValue: -10,
      tvInvestment: 100,
      status: "Not Aired",
      actualAirDate: "-",
      unitsCompleted: 5,
      unitsTotal: 1,
      unitLabel: "Slots Aired",
      notes: "",
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    })
  );

  // 11. Shadow ghost field injection rejected
  await assertFails(
    setDoc(doc(alice.firestore(), "memos", "memo-ghost"), {
      id: "memo-ghost",
      ownerId: "user-alice",
      kodMemo: "GHOST/01",
      klien: "Ghost",
      salesPerson: "",
      tempohKempen: "",
      displayTempohSiaran: "",
      filename: "",
      memoYear: 2026,
      isVerified: true,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    })
  );

  // 12. Valid scoped query succeeds
  await assertSucceeds(
    getDocs(
      query(
        collection(alice.firestore(), "memos"),
        where("ownerId", "==", "user-alice"),
        limit(20)
      )
    )
  );

  await testEnv.cleanup();
}
