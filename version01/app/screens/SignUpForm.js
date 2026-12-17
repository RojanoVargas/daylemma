import React, { useState } from "react"
import { View, Text, TextInput, TouchableOpacity, StyleSheet } from "react-native"
import { createUserWithEmailAndPassword, deleteUser } from "firebase/auth"
import { auth, db } from "../../config/firebaseConfig"
import { isValidUsername } from "../../utils/usernameValidator"
import { doc, runTransaction } from "firebase/firestore"

const SignUpForm = ({ onClose, switchToSignIn, setIsAuthenticated, customFontStyles }) => {
	const [email, setEmail] = useState("")
	const [password, setPassword] = useState("")
	const [username, setUsername] = useState("")
	const [error, setError] = useState("")

	const handleSignUp = async () => {
		const normalizedUsername = username.trim()
		if (normalizedUsername.length > 8) {
			setError("Username must be maximum 8 characters.")
			return
		}

		if (normalizedUsername.length < 4) {
			setError("Username must be at least 4 characters.")
			return
		}

		if (!isValidUsername(normalizedUsername)) {
			setError(
				"Username contains inappropriate words. Please choose another one."
			)
			return
		}

		try {
			await createUserWithEmailAndPassword(auth, email.trim(), password)
			const user = auth.currentUser
			if (!user) throw new Error("Account was created without a user")
			try {
				await runTransaction(db, async (transaction) => {
					const usernameRef = doc(db, "usernames", normalizedUsername.toLowerCase())
					if ((await transaction.get(usernameRef)).exists()) {
						const taken = new Error("Username is already taken")
						taken.code = "username-taken"
						throw taken
					}
					transaction.set(usernameRef, { uid: user.uid })
					transaction.set(doc(db, "users", user.uid), { username: normalizedUsername, email: email.trim() })
				})
			} catch (error) {
				await deleteUser(user)
				throw error
			}
			onClose()
		} catch (error) {
			setError(error.code === "username-taken" ? "Username is already taken. Please choose another one." : error.code === "auth/email-already-in-use" ? "That email is already registered." : "Could not create your account. Check your details and try again.")
		}
	}

	return (
		<View style={styles.container}>
			<Text style={[styles.title, customFontStyles]}>Sign Up</Text>
			{error ? <Text style={styles.error}>{error}</Text> : null}
			<TextInput
				placeholder="Username"
				style={styles.input}
				value={username}
				onChangeText={setUsername}
			/>
			<TextInput
				placeholder="Email"
				style={styles.input}
				value={email}
				onChangeText={setEmail}
			/>
			<TextInput
				placeholder="Password"
				secureTextEntry
				style={styles.input}
				value={password}
				onChangeText={setPassword}
			/>
			<TouchableOpacity style={styles.button} onPress={handleSignUp}>
				<Text style={styles.buttonText}>Submit</Text>
			</TouchableOpacity>
			<Text style={styles.switchText} onPress={switchToSignIn}>
				Already have an account? Sign In
			</Text>
		</View>
	)
}

const styles = StyleSheet.create({
	container: {
		padding: 40,
		backgroundColor: "white",
		borderRadius: 10,
	},
	title: {
		fontSize: 43,
		marginBottom: 20,
		textAlign: "center",
		paddingBottom: "20",
		color: "#A6E1D7",
		textShadowColor: "black",
		textShadowOffset: { width: 2, height: 2 },
		textShadowRadius: 1,
	},
	input: {
		height: 40,
		borderColor: "black",
		borderWidth: 1,
		marginBottom: 20,
		paddingHorizontal: 10,
		borderRadius: 12,
	},
	button: {
		backgroundColor: "#F49A9D",
		padding: 10,
		borderRadius: 5,
		alignItems: "center",
		marginTop: 5,
		marginBottom: 15,
		shadowColor: "black",
		shadowOffset: { width: -2, height: -2 },
		shadowRadius: 1,
		elevation: 5,
		shadowOpacity: 1
	},
	buttonText: {
		color: "white", // Change this to your desired text color
		fontSize: 16,
		textTransform: "uppercase", // Apply textTransform here
	},
	switchText: {
		marginTop: 20,
		color: "blue",
		textAlign: "center",
		fontSize: 15
	},
	error: { color: "#8a1c1c", marginBottom: 12, textAlign: "center" },
})

export default SignUpForm
