import { StatusBar } from "expo-status-bar";
import { LinearGradient } from "expo-linear-gradient";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
	Alert,
	Animated,
	Modal,
	SafeAreaView,
	StyleSheet,
	Text,
	TouchableOpacity,
	TouchableWithoutFeedback,
	View,
} from "react-native";
import { onAuthStateChanged, signOut } from "firebase/auth";
import { useFonts } from "expo-font";
import * as SplashScreen from "expo-splash-screen";
import { auth } from "./config/firebaseConfig";
import Header from "./app/screens/Header";
import SignInForm from "./app/screens/SignInForm";
import SignUpForm from "./app/screens/SignUpForm";
import UserProfileScreen from "./app/screens/UserProfileScreen";
import { FALLBACK_DILEMMA, getDilemma, getLocalDayId } from "./services/dilemmaService";
import { getVoteState, recordVote } from "./services/voteService";

SplashScreen.preventAutoHideAsync().catch(() => undefined);

export default function App() {
	const [fontsLoaded] = useFonts({
		"gord-quick": require("./app/assets/fonts/gordqucikblack-p7erv.ttf"),
	});
	const [user, setUser] = useState(null);
	const [dilemma, setDilemma] = useState(null);
	const [loadError, setLoadError] = useState("");
	const [countA, setCountA] = useState(0);
	const [countB, setCountB] = useState(0);
	const [hasVoted, setHasVoted] = useState(false);
	const [authModalVisible, setAuthModalVisible] = useState(false);
	const [profileModalVisible, setProfileModalVisible] = useState(false);
	const [authMode, setAuthMode] = useState("sign-in");
	const [isVoting, setIsVoting] = useState(false);
	const buttonScale = useRef(new Animated.Value(1)).current;
	const dilemmaId = useMemo(() => getLocalDayId(), []);

	useEffect(() => onAuthStateChanged(auth, setUser), []);

	useEffect(() => {
		let active = true;
		getDilemma(dilemmaId)
			.then((value) => {
				if (active) setDilemma(value || FALLBACK_DILEMMA);
			})
			.catch(() => {
				if (active) {
					setLoadError("We could not load today’s dilemma. Please try again later.");
					setDilemma(FALLBACK_DILEMMA);
				}
			});
		return () => {
			active = false;
		};
	}, [dilemmaId]);

	useEffect(() => {
		let active = true;
		getVoteState(dilemmaId, user)
			.then(({ countA: a, countB: b, hasVoted: voted }) => {
				if (active) {
					setCountA(a);
					setCountB(b);
					setHasVoted(voted);
				}
			})
			.catch(() => active && setLoadError("We could not load the vote totals."));
		return () => {
			active = false;
		};
	}, [dilemmaId, user]);

	useEffect(() => {
		if (fontsLoaded) SplashScreen.hideAsync().catch(() => undefined);
	}, [fontsLoaded]);

	const animateLogin = useCallback(() => {
		Animated.sequence([
			Animated.timing(buttonScale, { toValue: 1.2, duration: 100, useNativeDriver: true }),
			Animated.timing(buttonScale, { toValue: 1, duration: 100, useNativeDriver: true }),
		]).start();
	}, [buttonScale]);

	const openAuth = useCallback(() => {
		setAuthMode("sign-in");
		setAuthModalVisible(true);
	}, []);

	const vote = useCallback(async (voteType) => {
		if (!user) {
			animateLogin();
			openAuth();
			return;
		}
		if (hasVoted || isVoting) {
			Alert.alert("You’ve already voted", "Daylemma means one dilemma a day.");
			return;
		}

		setIsVoting(true);
		try {
			await recordVote(dilemmaId, voteType, user);
			const state = await getVoteState(dilemmaId, user);
			setCountA(state.countA);
			setCountB(state.countB);
			setHasVoted(true);
		} catch (error) {
			if (error.code === "already-voted") setHasVoted(true);
			else Alert.alert("Vote unavailable", "Please check your connection and try again.");
		} finally {
			setIsVoting(false);
		}
	}, [animateLogin, dilemmaId, hasVoted, isVoting, openAuth, user]);

	const handleSignOut = useCallback(async () => {
		try {
			await signOut(auth);
			setProfileModalVisible(false);
		} catch {
			Alert.alert("Sign out unavailable", "Please try again.");
		}
	}, []);

	if (!fontsLoaded) return null;

	const total = countA + countB;
	const flexA = total === 0 ? 1 : countA || 0.5;
	const flexB = total === 0 ? 1 : countB || 0.5;
	const percentage = (count) => (total ? `${((count / total) * 100).toFixed(2)}%` : "Hold to vote");
	const customFontStyles = { fontFamily: "gord-quick" };

	return (
		<SafeAreaView style={styles.safeArea}>
			<Header
				onLoginPress={openAuth}
				isAuthenticated={Boolean(user)}
				handleModal={() => setProfileModalVisible(true)}
				buttonScale={buttonScale}
			/>
			{loadError ? <Text style={styles.errorBanner}>{loadError}</Text> : null}
			<View style={styles.mainContainer}>
				<LinearGradient colors={["#A6E1D7", "#A6E1D7"]} style={[styles.option, { flex: flexA }]}>
					<TouchableOpacity style={styles.touchable} onLongPress={() => vote("aVotes")} delayLongPress={450} disabled={isVoting}>
						<Text style={styles.optionText}>{dilemma?.optionA || "Loading…"}</Text>
						<Text style={styles.percentage}>{hasVoted || total > 0 ? percentage(countA) : "Hold to vote"}</Text>
					</TouchableOpacity>
				</LinearGradient>
				<View style={styles.divider} />
				<LinearGradient colors={["#F49A9D", "#F49A9D"]} style={[styles.option, { flex: flexB }]}>
					<TouchableOpacity style={styles.touchable} onLongPress={() => vote("bVotes")} delayLongPress={450} disabled={isVoting}>
						<Text style={styles.optionText}>{dilemma?.optionB || "Loading…"}</Text>
						<Text style={styles.percentage}>{hasVoted || total > 0 ? percentage(countB) : "Hold to vote"}</Text>
					</TouchableOpacity>
				</LinearGradient>
			</View>
			<Modal transparent animationType="slide" visible={authModalVisible} onRequestClose={() => setAuthModalVisible(false)}>
				<TouchableWithoutFeedback onPress={() => setAuthModalVisible(false)}>
					<View style={styles.modalOverlay}><TouchableWithoutFeedback><View style={styles.modalContainer}>
						{authMode === "sign-in" ? <SignInForm onClose={() => setAuthModalVisible(false)} switchToSignUp={() => setAuthMode("sign-up")} customFontStyles={customFontStyles} /> : <SignUpForm onClose={() => setAuthModalVisible(false)} switchToSignIn={() => setAuthMode("sign-in")} customFontStyles={customFontStyles} />}
					</View></TouchableWithoutFeedback></View>
				</TouchableWithoutFeedback>
			</Modal>
			<Modal transparent animationType="slide" visible={profileModalVisible} onRequestClose={() => setProfileModalVisible(false)}>
				<TouchableWithoutFeedback onPress={() => setProfileModalVisible(false)}>
					<View style={styles.modalOverlay}><TouchableWithoutFeedback><View style={styles.profileContainer}><UserProfileScreen customFontStyles={customFontStyles} SignOut={handleSignOut} /></View></TouchableWithoutFeedback></View>
				</TouchableWithoutFeedback>
			</Modal>
			<StatusBar style="auto" />
		</SafeAreaView>
	);
}

const styles = StyleSheet.create({
	safeArea: { flex: 1, backgroundColor: "#fff" },
	mainContainer: { flex: 1, alignItems: "center", justifyContent: "center" },
	option: { width: "100%", alignItems: "center", justifyContent: "center" },
	touchable: { width: "100%", height: "100%", alignItems: "center", justifyContent: "center" },
	optionText: { fontFamily: "gord-quick", fontSize: 50, color: "white", textTransform: "uppercase", textAlign: "center", textShadowColor: "black", textShadowOffset: { width: 4, height: 2 }, textShadowRadius: 1, padding: 10 },
	percentage: { fontFamily: "gord-quick", fontSize: 38, color: "white", textShadowColor: "black", textShadowOffset: { width: 4, height: 2 }, textShadowRadius: 1 },
	divider: { height: 4, width: "100%", backgroundColor: "#000" },
	errorBanner: { color: "#8a1c1c", padding: 8, textAlign: "center" },
	modalOverlay: { flex: 1, justifyContent: "center", alignItems: "center", backgroundColor: "rgba(0,0,0,0.35)" },
	modalContainer: { width: "84%", backgroundColor: "white", borderRadius: 10 },
	profileContainer: { width: 300, height: 400, padding: 20, backgroundColor: "white", borderRadius: 10 },
});
