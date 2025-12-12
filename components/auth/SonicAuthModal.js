// components/auth/SonicAuthModal.js
import { useState, useEffect } from "react";
import { useSonicWallet } from "../../context/SonicWalletContext";
import { validateStrongPassword } from "../../utils/sonic/auth";
import { Eye, EyeOff } from "lucide-react";

export default function SonicAuthModal() {
  const {
    showAuthModal,
    closeAuthModal,
    register,
    login,
    isLoading
  } = useSonicWallet();

  const [mode, setMode] = useState("login"); // login | register
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");

  const [passwordErrors, setPasswordErrors] = useState([]);
  const [showStrength, setShowStrength] = useState(false);
  const [errorMsg, setErrorMsg] = useState("");

  const [showPassword, setShowPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);

  /* ------------------------------------------------------------
     PASSWORD STRENGTH CHECK
  ------------------------------------------------------------ */
  useEffect(() => {
    if (mode === "register" && password.length > 0) {
      const result = validateStrongPassword(password);
      setPasswordErrors(result.errors);
      setShowStrength(true);
    } else {
      setShowStrength(false);
      setPasswordErrors([]);
    }
  }, [password, mode]);

  /* ------------------------------------------------------------
     SUBMIT HANDLER
  ------------------------------------------------------------ */
  const handleSubmit = async () => {
    setErrorMsg("");

    if (!username || !password) {
      setErrorMsg("Username and password required.");
      return;
    }

    if (mode === "register") {
      const pwCheck = validateStrongPassword(password);
      if (!pwCheck.isValid) {
        setErrorMsg(pwCheck.errors[0] || "Weak password");
        return;
      }

      if (password !== confirmPassword) {
        setErrorMsg("Passwords do not match.");
        return;
      }

      const result = await register(username, password);
      if (!result.success) {
        setErrorMsg(result.error || "Registration failed");
        return;
      }
    }

    if (mode === "login") {
      const result = await login(username, password);
      if (!result.success) {
        setErrorMsg(result.error || "Invalid login");
        return;
      }
    }

    closeAuthModal();
  };

  /* ------------------------------------------------------------
     SWITCH MODE
  ------------------------------------------------------------ */
  const switchMode = () => {
    setMode(mode === "login" ? "register" : "login");
    setPassword("");
    setConfirmPassword("");
    setPasswordErrors([]);
    setErrorMsg("");
  };

  /* ------------------------------------------------------------
     SAFE EARLY RETURN
  ------------------------------------------------------------ */
  if (!showAuthModal) return null;

  /* ------------------------------------------------------------
     UI
  ------------------------------------------------------------ */
  return (
    <div className="fixed inset-0 bg-black/70 backdrop-blur-xl z-50 flex items-center justify-center
                    animate-fadeIn p-4">

      <div className="
        bg-dark-900 border border-cyan-400/30 rounded-2xl shadow-neon-blue p-8 w-full max-w-md
        transform transition-all duration-300 animate-scaleIn
      ">

        {/* HEADER */}
        <h2 className="text-3xl font-bold text-center mb-6 text-gradient-rainbow">
          {mode === "register" ? "Create Sonic Wallet" : "Login to Sonic Wallet"}
        </h2>

        {/* USERNAME INPUT */}
        <input
          className="w-full px-4 py-3 rounded-xl bg-dark-700 border border-cyan-400/30 text-white
                     focus:border-cyan-400 outline-none mb-4"
          placeholder="Username (3–20 chars)"
          value={username}
          onChange={(e) => setUsername(e.target.value)}
        />

        {/* PASSWORD INPUT */}
        <div className="relative mb-3">
          <input
            type={showPassword ? "text" : "password"}
            className="w-full px-4 py-3 rounded-xl bg-dark-700 border border-cyan-400/30 text-white
                       focus:border-cyan-400 outline-none"
            placeholder="Password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
          />

          {/* Eye Toggle */}
          <span
            className="absolute right-3 top-3 cursor-pointer text-cyan-300 hover:text-white"
            onClick={() => setShowPassword(!showPassword)}
          >
            {showPassword ? <EyeOff size={20} /> : <Eye size={20} />}
          </span>
        </div>

        {/* CONFIRM PASSWORD (REGISTER MODE ONLY) */}
        {mode === "register" && (
          <div className="relative mb-4">
            <input
              type={showConfirmPassword ? "text" : "password"}
              className="w-full px-4 py-3 rounded-xl bg-dark-700 border border-cyan-400/30 text-white
                         focus:border-cyan-400 outline-none"
              placeholder="Confirm Password"
              value={confirmPassword}
              onChange={(e) => setConfirmPassword(e.target.value)}
            />

            <span
              className="absolute right-3 top-3 cursor-pointer text-cyan-300 hover:text-white"
              onClick={() => setShowConfirmPassword(!showConfirmPassword)}
            >
              {showConfirmPassword ? <EyeOff size={20} /> : <Eye size={20} />}
            </span>
          </div>
        )}

        {/* PASSWORD STRENGTH */}
        {showStrength && (
          <div className="mb-4 text-sm">
            {passwordErrors.length > 0 ? (
              <div className="bg-red-500/10 text-red-400 border border-red-500/30 p-3 rounded-lg">
                {passwordErrors.map((err, i) => (
                  <p key={i}>• {err}</p>
                ))}
              </div>
            ) : (
              <p className="text-green-400 bg-green-500/10 border border-green-500/30 p-2 rounded-lg">
                Strong password ✔
              </p>
            )}
          </div>
        )}

        {/* ERROR */}
        {errorMsg && (
          <div className="text-red-400 text-center text-sm mb-4">{errorMsg}</div>
        )}

        {/* SUBMIT BUTTON */}
        <button
          onClick={handleSubmit}
          disabled={isLoading}
          className="w-full py-3 rounded-xl bg-gradient-to-r from-cyan-400 to-purple-500
                     text-white font-semibold hover:scale-105 transition-all shadow-lg mb-4"
        >
          {isLoading
            ? "Processing..."
            : mode === "register"
            ? "Create Wallet"
            : "Login"}
        </button>

        {/* SWITCH MODE */}
        <button
          onClick={switchMode}
          className="w-full text-center text-cyan-400 text-sm underline hover:text-cyan-200"
        >
          {mode === "register"
            ? "Already have a wallet? Login"
            : "New user? Create Sonic Wallet"}
        </button>

        {/* CLOSE */}
        <button
          onClick={closeAuthModal}
          className="w-full text-center text-gray-400 hover:text-white mt-4 text-sm"
        >
          Close
        </button>
      </div>
    </div>
  );
}
