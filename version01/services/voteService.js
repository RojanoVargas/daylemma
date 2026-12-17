import {
	doc,
	getDoc,
	increment,
	runTransaction,
	serverTimestamp,
	setDoc,
} from "firebase/firestore";
import { db } from "../config/firebaseConfig";

const voteTypes = new Set(["aVotes", "bVotes"]);

const legacyEmailKey = (email = "") =>
	email.replace(/[./]/g, (match) => encodeURIComponent(match));

const summaryRef = (dilemmaId) => doc(db, "votes", dilemmaId);
const userVoteRef = (dilemmaId, uid) => doc(db, "votes", dilemmaId, "users", uid);

export async function ensureVoteSummary(dilemmaId) {
	const ref = summaryRef(dilemmaId);
	if (!(await getDoc(ref)).exists()) {
		await setDoc(ref, { aVotes: 0, bVotes: 0, updatedAt: serverTimestamp() });
	}
}

export async function getVoteState(dilemmaId, user) {
	const summarySnapshot = await getDoc(summaryRef(dilemmaId));
	const userSnapshot = user
		? await getDoc(userVoteRef(dilemmaId, user.uid))
		: null;
	const data = summarySnapshot.exists() ? summarySnapshot.data() : {};
	const legacyVoted = Boolean(
		user && data.votesByUser?.[legacyEmailKey(user.email)],
	);

	return {
		countA: Number(data.aVotes || 0),
		countB: Number(data.bVotes || 0),
		hasVoted: Boolean(userSnapshot?.exists()) || legacyVoted,
	};
}

export async function recordVote(dilemmaId, voteType, user) {
	if (!voteTypes.has(voteType) || !user?.uid) throw new Error("Invalid vote");

	await ensureVoteSummary(dilemmaId);

	return runTransaction(db, async (transaction) => {
		const summary = await transaction.get(summaryRef(dilemmaId));
		const existingVote = await transaction.get(userVoteRef(dilemmaId, user.uid));

		if (
			existingVote.exists() ||
			summary.data()?.votesByUser?.[legacyEmailKey(user.email)]
		) {
			const error = new Error("Already voted");
			error.code = "already-voted";
			throw error;
		}
		if (!summary.exists()) throw new Error("Vote summary is unavailable");

		transaction.set(
			summaryRef(dilemmaId),
			{ [voteType]: increment(1), updatedAt: serverTimestamp() },
			{ merge: true },
		);
		transaction.set(userVoteRef(dilemmaId, user.uid), {
			uid: user.uid,
			voteType,
			createdAt: serverTimestamp(),
		});
	});
}
