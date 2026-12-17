import { doc, getDoc } from "firebase/firestore";
import { db } from "../config/firebaseConfig";

export const FALLBACK_DILEMMA = {
	optionA: "Option A 🤔",
	optionB: "Option B 🤯",
};

export async function getDilemma(dilemmaId) {
	const snapshot = await getDoc(doc(db, "dilemmas", dilemmaId));

	if (!snapshot.exists()) return null;

	const data = snapshot.data();
	if (typeof data.optionA !== "string" || typeof data.optionB !== "string") {
		throw new Error("Dilemma data is invalid");
	}

	return { optionA: data.optionA, optionB: data.optionB };
}

export function getLocalDayId(date = new Date()) {
	const year = date.getFullYear();
	const month = String(date.getMonth() + 1).padStart(2, "0");
	const day = String(date.getDate()).padStart(2, "0");
	return `${year}-${month}-${day}`;
}
