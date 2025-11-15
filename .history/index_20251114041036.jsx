import React, { useState, useEffect, useCallback, useMemo } from 'react'; 
import { initializeApp } from 'firebase/app';
import {
    getAuth,
    signInAnonymously,
    signInWithCustomToken,
    onAuthStateChanged,
    signOut
} from 'firebase/auth';
import {
    getFirestore,
    doc,
    setDoc,
    getDoc,
    collection,
    onSnapshot,
    addDoc,
    query,
    getDocs,
    setLogLevel
} from 'firebase/firestore';
import {
    Home,
    Users,
    Briefcase,
    LogIn,
    LogOut,
    Settings,
    Shield,
    Zap,
    Droplet,
    Brain,
    Bot,
    Send,
    Loader2,
    X,
    Menu,
    Building,
    UserPlus,
    KeyRound,
    CreditCard,
    Bitcoin,
    Map,
    Database,
    FileText,
    BarChart2,
    CheckCircle,
    Globe,
    Leaf,
    Repeat,
    HelpCircle,
    Lightbulb, // For Novelty Search
    Lock, // For Pro Feature
    RefreshCw, // For Auto-Update
    Feather // For Lightweight
} from 'lucide-react';

// --- (MANDATORY) FIREBASE CONFIG ---
// This configuration is automatically provided by the environment.
let firebaseConfig;
try {
    firebaseConfig = JSON.parse(typeof __firebase_config !== 'undefined' ? __firebase_config : '{}');
} catch (e) {
    console.error("Failed to parse firebase config:", e);
    firebaseConfig = {};
}

// This app ID is automatically provided.
const appId = typeof __app_id !== 'undefined' ? __app_id : 'default-app-id';

// Initialize Firebase
const app = initializeApp(firebaseConfig);
const auth = getAuth(app);
const db = getFirestore(app);
setLogLevel('Debug'); // Enable Firestore logging

// --- END FIREBASE CONFIG ---

// --- GEMINI API CALLER ---
// Utility for exponential backoff retry
const fetchWithBackoff = async (url, options, retries = 5, delay = 1000) => {
    try {
        const response = await fetch(url, options);
        if (!response.ok) {
            if (response.status === 429 && retries > 0) {
                // Throttled, retry with backoff
                await new Promise(res => setTimeout(res, delay));
                return fetchWithBackoff(url, options, retries - 1, delay * 2);
            }
            throw new Error(`HTTP error! status: ${response.status}`);
        }
        return response.json();
    } catch (error) {
        console.error("Fetch error:", error);
        if (retries > 0) {
            await new Promise(res => setTimeout(res, delay));
            return fetchWithBackoff(url, options, retries - 1, delay * 2);
        }
        throw error;
    }
};

// Main Gemini API call function
const callGeminiApi = async (prompt, chatHistory) => {
    const apiKey = ""; // API key is handled by the environment
    const apiUrl = `https://generativeloanguage.googleapis.com/v1beta/models/gemini-2.5-flash-preview-09-2025:generateContent?key=${apiKey}`;

    const systemPrompt = `You are 'Jal-Sahayak' (Water Assistant), an expert AI from ChitraHarsha JalaAnveshan.
You are a "Made in India" AI.
Your expertise includes:
1.  **Innovative Water Exploration:** AI-powered geophysical surveys, remote sensing, drone mapping.
2.  **Well Boring Tech:** Sonic Drilling, Horizontal Directional Drilling (HDD), automated rigs.
3.  **Green Resources:** Solar-powered pumps, rainwater harvesting, managed aquifer recharge (MAR), biodegradable drilling fluids.
4.  **Indian Government Regulations:** You are an expert on Central Ground Water Authority (CGWA) guidelines, No Objection Certificates (NOCs), IS 10500 standards, and state-specific water policies.
Answer user queries concisely and technically. Use your grounded search tool to find the most current regulations and tech.`;

    const contents = [
        ...chatHistory.map(item => ({
            role: item.role === 'user' ? 'user' : 'model',
            parts: [{ text: item.text }]
        })),
        { role: 'user', parts: [{ text: prompt }] }
    ];

    const payload = {
        contents: contents,
        systemInstruction: {
            parts: [{ text: systemPrompt }]
        },
        tools: [{ "google_search": {} }], // Enable Google Search grounding
    };

    try {
        const result = await fetchWithBackoff(apiUrl, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(payload)
        });

        const candidate = result.candidates?.[0];
        if (candidate && candidate.content?.parts?.[0]?.text) {
            const text = candidate.content.parts[0].text;
            let sources = [];
            const groundingMetadata = candidate.groundingMetadata;
            if (groundingMetadata && groundingMetadata.groundingAttributions) {
                sources = groundingMetadata.groundingAttributions
                    .map(attr => ({
                        uri: attr.web?.uri,
                        title: attr.web?.title,
                    }))
                    .filter(source => source.uri && source.title);
            }
            return { text, sources };
        } else {
            console.error("Unexpected API response structure:", result);
            return { text: "I'm sorry, I couldn't process that request. Please try again.", sources: [] };
        }
    } catch (error) {
        console.error('Error calling Gemini API:', error);
        return { text: "Error connecting to the AI assistant. Please check your connection.", sources: [] };
    }
};
// --- END GEMINI API ---

// --- (COMPONENT) AI CHAT ASSISTANT ---
const AiChatAssistant = ({ onClose }) => {
    const [chatHistory, setChatHistory] = useState([]);
    const [input, setInput] = useState('');
    const [isLoading, setIsLoading] = useState(false);

    useEffect(() => {
        setChatHistory([{
            role: 'model',
            text: "Namaste! I am 'Jal-Sahayak', your AI assistant for water exploration. How can I help you with our technology or Indian groundwater regulations today?",
            sources: []
        }]);
    }, []);

    const handleSubmit = async (e) => {
        e.preventDefault();
        if (!input.trim() || isLoading) return;

        const userMessage = { role: 'user', text: input.trim(), sources: [] };
        const newChatHistory = [...chatHistory, userMessage];
        setChatHistory(newChatHistory);
        setInput('');
        setIsLoading(true);

        try {
            const { text, sources } = await callGeminiApi(input.trim(), newChatHistory);
            const modelMessage = { role: 'model', text, sources };
            setChatHistory([...newChatHistory, modelMessage]);
        } catch (error) {
            setChatHistory([...newChatHistory, { role: 'model', text: "Sorry, I'm having trouble connecting.", sources: [] }]);
        } finally {
            setIsLoading(false);
        }
    };

    return (
        <div className="fixed inset-0 bg-black/70 backdrop-blur-sm z-50 flex items-center justify-center p-4">
            <div className="bg-gray-900 border border-cyan-500/30 rounded-2xl shadow-2xl shadow-cyan-500/20 w-full max-w-2xl h-[90vh] flex flex-col overflow-hidden">
                <header className="p-4 flex justify-between items-center border-b border-gray-700">
                    <div className="flex items-center gap-3">
                        <Bot className="w-8 h-8 text-cyan-400" />
                        <div>
                            <h2 className="text-xl font-bold text-white">Jal-Sahayak</h2>
                            <p className="text-sm text-cyan-400">AI Water Exploration Assistant</p>
                        </div>
                    </div>
                    <button onClick={onClose} className="text-gray-400 hover:text-white transition-colors">
                        <X className="w-6 h-6" />
                    </button>
                </header>

                <div className="flex-1 overflow-y-auto p-4 space-y-4">
                    {chatHistory.map((item, index) => (
                        <div key={index} className={`flex ${item.role === 'user' ? 'justify-end' : 'justify-start'}`}>
                            <div className={`max-w-[80%] p-3 rounded-xl ${item.role === 'user' ? 'bg-cyan-600 text-white' : 'bg-gray-800 text-gray-200'}`}>
                                <p className="whitespace-pre-wrap">{item.text}</p>
                                {item.sources && item.sources.length > 0 && (
                                    <div className="mt-2 border-t border-gray-700 pt-2">
                                        <h4 className="text-xs font-semibold mb-1">Sources:</h4>
                                        <ul className="space-y-1">
                                            {item.sources.map((source, i) => (
                                                <li key={i}>
                                                    <a href={source.uri} target="_blank" rel="noopener noreferrer" className="text-xs text-cyan-300 hover:underline truncate block">
                                                        {i + 1}. {source.title}
                                                    </a>
                                                </li>
                                            ))}
                                        </ul>
                                    </div>
                                )}
                            </div>
                        </div>
                    ))}
                    {isLoading && (
                        <div className="flex justify-start">
                            <div className="max-w-[80%] p-3 rounded-xl bg-gray-800 text-gray-200">
                                <Loader2 className="w-5 h-5 animate-spin text-cyan-400" />
                            </div>
                        </div>
                    )}
                </div>

                <form onSubmit={handleSubmit} className="p-4 border-t border-gray-700">
                    <div className="flex items-center gap-2 bg-gray-800 rounded-lg p-2">
                        <input
                            type="text"
                            value={input}
                            onChange={(e) => setInput(e.target.value)}
                            placeholder="Ask about CGWA rules or our AI drilling..."
                            className="flex-1 bg-transparent text-white placeholder-gray-500 focus:outline-none"
                            disabled={isLoading}
                        />
                        <button
                            type="submit"
                            className="bg-cyan-500 hover:bg-cyan-400 text-white p-2 rounded-md disabled:opacity-50 transition-colors"
                            disabled={isLoading || !input.trim()}
                        >
                            <Send className="w-5 h-5" />
                        </button>
                    </div>
                </form>
            </div>
        </div>
    );
};

export default function App() {
    return (
        <div className="font-inter">
            <AiChatAssistant onClose={() => {}} />
        </div>
    );
}ri} target="_blank" rel="noopener noreferrer" className="text-xs text-cyan-300 hover:underline truncate block">
                                                        {i + 1}. {source.title}
                                                    </a>
                                                </li>
                                            ))}
                                        </ul>
                                    </div>
                                )}
                            </div>
                        </div>
                    ))}
                    {isLoading && (
                        <div className="flex justify-start">
                            <div className="max-w-[80%] p-3 rounded-xl bg-gray-800 text-gray-200">
                                <Loader2 className="w-5 h-5 animate-spin text-cyan-400" />
                            </div>
                        </div>
                    )}
                </div>

                <form onSubmit={handleSubmit} className="p-4 border-t border-gray-700">
                    <div className="flex items-center gap-2 bg-gray-800 rounded-lg p-2">
                        <input
                            type="text"
                            value={input}
                            onChange={(e) => setInput(e.target.value)}
                            placeholder="Ask about CGWA rules or our AI drilling..."
                            className="flex-1 bg-transparent text-white placeholder-gray-500 focus:outline-none"
                            disabled={isLoading}
                        />
                        <button
                            type="submit"
                            className="bg-cyan-500 hover:bg-cyan-400 text-white p-2 rounded-md disabled:opacity-50 transition-colors"
                            disabled={isLoading || !input.trim()}
                        >
                            <Send className="w-5 h-5" />
                        </button>
                    </div>
                </form>
            </div>
        </div>
    );
};
// --- END AI CHAT ---

// --- (COMPONENT) LOGIN/REGISTER MODAL ---
const LoginModal = ({ onClose, onLoginSuccess }) => {
    const [activeTab, setActiveTab] = useState('register'); // 'register', 'login', 'job'
    const [email, setEmail] = useState('');
    const [password, setPassword] = useState('');
   
    // Form fields from PDF
    const [fullName, setFullName] = useState('');
    const [mobile, setMobile] = useState('');
    const [address, setAddress] = useState('');
    const [city, setCity] = useState('');
    const [state, setState] = useState('');
    const [pincode, setPincode] = useState('');
    const [idProof, setIdProof] = useState(''); // Aadhar/PAN
    const [bankAccount, setBankAccount] = useState('');
    const [bankName, setBankName] = useState('');
    const [ifsc, setIfsc] = useState('');
    const [jobRole, setJobRole] = useState('');
   
    const [error, setError] = useState('');
    const [isLoading, setIsLoading] = useState(false);
   
    const currentAuth = getAuth();
    const userId = currentAuth.currentUser?.uid;

    const handleRegister = async (e) => {
        e.preventDefault();
        setError('');
        setIsLoading(true);

        if (!userId) {
            setError("Authentication not ready. Please try again.");
            setIsLoading(false);
            return;
        }

        try {
            // This simulates the complex registration from the PDF
            const userProfilePath = `/artifacts/${appId}/users/${userId}/profile`;
            const profileData = {
                email,
                fullName,
                mobile,
                address,
                city,
                state,
                pincode,
                idProof,
                bankAccount,
                bankName,
                ifsc,
                registrationType: activeTab,
                jobRole: activeTab === 'job' ? jobRole : null,
                createdAt: new Date().toISOString(),
                virtualId: `CHV-${Date.now().toString().slice(-6)}`
            };

            await setDoc(doc(db, userProfilePath), profileData);
           
            // On success
            onLoginSuccess(profileData);
            onClose();

        } catch (err) {
            console.error("Registration error:", err);
            setError("Failed to create profile. Please check the console.");
        } finally {
            setIsLoading(false);
        }
    };
   
    const handleLogin = (e) => {
        e.preventDefault();
        setError('');
        setIsLoading(true);
        // In a real app, you'd use signInWithEmailAndPassword.
        // Here we just fetch the profile for the *existing* anonymous user.
        // This is a prototype limitation.
        const fetchProfile = async () => {
             if (!userId) {
                setError("Authentication not ready. Please try again.");
                setIsLoading(false);
                return;
            }
            const userProfilePath = `/artifacts/${appId}/users/${userId}/profile`;
            const docSnap = await getDoc(doc(db, userProfilePath));
            if (docSnap.exists()) {
                onLoginSuccess(docSnap.data());
                onClose();
            } else {
                setError("No profile found. Please register first.");
            }
            setIsLoading(false);
        }
        fetchProfile().catch(err => {
            setError("Login failed.");
            setIsLoading(false);
        });
    };
   
    const renderForm = () => {
        if (activeTab === 'login') {
            return (
                <form onSubmit={handleLogin} className="space-y-4">
                     <div>
                        <label className="text-sm font-medium text-gray-400">Email</label>
                        <input
                            type="email"
                            value={email}
                            onChange={(e) => setEmail(e.target.value)}
                            className="w-full p-3 bg-gray-800 border border-gray-700 rounded-lg text-white focus:outline-none focus:ring-2 focus:ring-cyan-500"
                            placeholder="user@example.com"
                        />
                    </div>
                    <div>
                        <label className="text-sm font-medium text-gray-400">Password</label>
                        <input
                            type="password"
                            value={password}
                            onChange={(e) => setPassword(e.target.value)}
                            className="w-full p-3 bg-gray-800 border border-gray-700 rounded-lg text-white focus:outline-none focus:ring-2 focus:ring-cyan-500"
                            placeholder="********"
                        />
                    </div>
                    <button
                        type="submit"
                        disabled={isLoading}
                        className="w-full p-3 bg-cyan-600 text-white rounded-lg font-semibold hover:bg-cyan-500 transition-colors shadow-lg shadow-cyan-500/30 disabled:opacity-50 flex items-center justify-center"
                    >
                        {isLoading ? <Loader2 className="animate-spin w-5 h-5" /> : "Login with Passkey (Demo)"}
                    </button>
                </form>
            );
        }
       
        // New User Registration or Job Seeker
        return (
            <form onSubmit={handleRegister} className="space-y-4 h-[50vh] overflow-y-auto pr-2">
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    <div>
                        <label className="text-sm font-medium text-gray-400">Full Name</label>
                        <input type="text" value={fullName} onChange={(e) => setFullName(e.target.value)} className="w-full p-3 bg-gray-800 border border-gray-700 rounded-lg text-white focus:outline-none focus:ring-2 focus:ring-cyan-500" required />
                    </div>
                    <div>
                        <label className="text-sm font-medium text-gray-400">Mobile Number</label>
                        <input type="tel" value={mobile} onChange={(e) => setMobile(e.target.value)} className="w-full p-3 bg-gray-800 border border-gray-700 rounded-lg text-white focus:outline-none focus:ring-2 focus:ring-cyan-500" required />
                    </div>
                    <div>
                        <label className="text-sm font-medium text-gray-400">Email</label>
                        <input type="email" value={email} onChange={(e) => setEmail(e.target.value)} className="w-full p-3 bg-gray-800 border border-gray-700 rounded-lg text-white focus:outline-none focus:ring-2 focus:ring-cyan-500" required />
                    </div>
                    <div>
                        <label className="text-sm font-medium text-gray-400">Password</label>
                        <input type="password" value={password} onChange={(e) => setPassword(e.target.value)} className="w-full p-3 bg-gray-800 border border-gray-700 rounded-lg text-white focus:outline-none focus:ring-2 focus:ring-cyan-500" required />
                    </div>
                </div>
               
                <div>
                    <label className="text-sm font-medium text-gray-400">Address / Street</label>
                    <input type="text" value={address} onChange={(e) => setAddress(e.target.value)} className="w-full p-3 bg-gray-800 border border-gray-700 rounded-lg text-white focus:outline-none focus:ring-2 focus:ring-cyan-500" />
                </div>
               
                <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                     <div>
                        <label className="text-sm font-medium text-gray-400">City</label>
                        <input type="text" value={city} onChange={(e) => setCity(e.target.value)} className="w-full p-3 bg-gray-800 border border-gray-700 rounded-lg text-white focus:outline-none focus:ring-2 focus:ring-cyan-500" />
                    </div>
                     <div>
                        <label className="text-sm font-medium text-gray-400">State</label>
                        <input type="text" value={state} onChange={(e) => setState(e.target.value)} className="w-full p-3 bg-gray-800 border border-gray-700 rounded-lg text-white focus:outline-none focus:ring-2 focus:ring-cyan-500" />
                    </div>
                     <div>
                        <label className="text-sm font-medium text-gray-400">Pin Code</label>
                        <input type="text" value={pincode} onChange={(e) => setPincode(e.target.value)} className="w-full p-3 bg-gray-800 border border-gray-700 rounded-lg text-white focus:outline-none focus:ring-2 focus:ring-cyan-500" />
                    </div>
                </div>
               
                {activeTab === 'job' && (
                    <div>
                        <label className="text-sm font-medium text-gray-400">Select Department (from PDF)</label>
                        <select
                            value={jobRole}
                            onChange={(e) => setJobRole(e.target.value)}
                            className="w-full p-3 bg-gray-800 border border-gray-700 rounded-lg text-white focus:outline-none focus:ring-2 focus:ring-cyan-500"
                            required
                        >
                            <option value="">-- Select a Department --</option>
                            <option value="HR">HR Department</option>
                            <option value="Finance">Finance Department</option>
                            <option value="Data Analyst">Data Analyst</option>
                            <option value="Data Scientist">Data Scientist</option>
                            <option value="AI/ML Engineer">AI/ML Engineer</option>
                            <option value="Researcher">Research & Development</option>
                            <option value="Drilling Engineer">Drilling Engineer / Operations</option>
                            <option value="Design">Interior Design</option>
                            <option value="Transport">Transportation</option>
                            <option value="Security">Security</option>
                            <option value="Other">Other</option>
                        </select>
                    </div>
                )}
               
                <h3 className="text-lg font-semibold text-cyan-400 pt-2 border-t border-gray-700">Verification Details (As per PDF)</h3>
               
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    <div>
                        <label className="text-sm font-medium text-gray-400">Aadhaar / PAN Number</label>
                        <input type="text" value={idProof} onChange={(e) => setIdProof(e.target.value)} className="w-full p-3 bg-gray-800 border border-gray-700 rounded-lg text-white focus:outline-none focus:ring-2 focus:ring-cyan-500" />
                    </div>
                     <div>
                        <label className="text-sm font-medium text-gray-400">Bank Account Number</label>
                        <input type="text" value={bankAccount} onChange={(e) => setBankAccount(e.target.value)} className="w-full p-3 bg-gray-800 border border-gray-700 rounded-lg text-white focus:outline-none focus:ring-2 focus:ring-cyan-500" />
                    </div>
                     <div>
                        <label className="text-sm font-medium text-gray-400">Bank Name</label>
                        <input type="text" value={bankName} onChange={(e) => setBankName(e.target.value)} className="w-full p-3 bg-gray-800 border border-gray-700 rounded-lg text-white focus:outline-none focus:ring-2 focus:ring-cyan-500" />
                    </div>
                     <div>
                        <label className="text-sm font-medium text-gray-400">IFSC Code</label>
                        <input type="text" value={ifsc} onChange={(e) => setIfsc(e.target.value)} className="w-full p-3 bg-gray-800 border border-gray-700 rounded-lg text-white focus:outline-none focus:ring-2 focus:ring-cyan-500" />
                    </div>
                </div>

                <button
                    type="submit"
                    disabled={isLoading}
                    className="w-full p-3 bg-cyan-600 text-white rounded-lg font-semibold hover:bg-cyan-500 transition-colors shadow-lg shadow-cyan-500/30 disabled:opacity-50 flex items-center justify-center"
                >
                    {isLoading ? <Loader2 className="animate-spin w-5 h-5" /> : `Register as ${activeTab === 'job' ? 'Job Seeker' : 'New User'}`}
                </button>
            </form>
        );
    };

    return (
        <div className="fixed inset-0 bg-black/70 backdrop-blur-sm z-40 flex items-center justify-center p-4">
            <div className="bg-gray-900 border border-cyan-500/30 rounded-2xl shadow-2xl shadow-cyan-500/20 w-full max-w-3xl overflow-hidden">
                <header className="p-4 flex justify-between items-center border-b border-gray-700">
                    <h2 className="text-2xl font-bold text-white">ChitraHarsha JalaAnveshan Portal</h2>
                    <button onClick={onClose} className="text-gray-400 hover:text-white transition-colors">
                        <X className="w-6 h-6" />
                    </button>
                </header>

                <div className="p-6">
                    <div className="flex border-b border-gray-700 mb-4">
                        <TabButton
                            icon={UserPlus}
                            label="New User"
                            isActive={activeTab === 'register'}
                            onClick={() => setActiveTab('register')}
                        />
                        <TabButton
                            icon={Briefcase}
                            label="Job Seeker"
                            isActive={activeTab === 'job'}
                            onClick={() => setActiveTab('job')}
                        />
                         <TabButton
                            icon={KeyRound}
                            label="User Login"
                            isActive={activeTab === 'login'}
                            onClick={() => setActiveTab('login')}
                        />
                    </div>
                   
                    {error && <p className="text-red-400 bg-red-900/30 border border-red-500 p-3 rounded-lg mb-4">{error}</p>}

                    {renderForm()}
                </div>
            </div>
        </div>
    );
};

const TabButton = ({ icon: Icon, label, isActive, onClick }) => (
    <button
        onClick={onClick}
        className={`flex-1 flex items-center justify-center gap-2 p-3 font-medium border-b-2 transition-all ${
            isActive
                ? 'border-cyan-500 text-cyan-400'
                : 'border-transparent text-gray-500 hover:text-gray-300'
        }`}
    >
        <Icon className="w-5 h-5" />
        <span>{label}</span>
    </button>
);
// --- END LOGIN MODAL ---

// --- (COMPONENT) LANDING PAGE (PUBLIC) ---
const LandingPage = ({ onLoginClick, onChatClick }) => {
    return (
        <div className="bg-gray-950 text-gray-200 font-inter">
            <Header onLoginClick={onLoginClick} onChatClick={onChatClick} />
            <HeroSection onLoginClick={onLoginClick} onChatClick={onChatClick} />
            <FeaturesSection />
            <ServicesSection />
            <BlogSection /> {/* --- NEW SECTION --- */}
            <CareersSection />
            <AboutSection />
            <FAQSection />
            <PrivacyPolicySection />
            <TermsSection />
            <Footer />
        </div>
    );
};

const Header = ({ onLoginClick, onChatClick, isDashboard = false, onLogout, onNavClick }) => {
    const [isMobileMenuOpen, setIsMobileMenuOpen] = useState(false);
   
    // --- UPDATED NAV ITEMS ---
    const navItems = isDashboard ? [
        { name: 'Dashboard', icon: Home, page: 'home' },
        { name: 'My Projects', icon: Map, page: 'projects' },
        { name: 'AI Assistant', icon: Bot, page: 'ai' },
        { name: 'Novelty Search', icon: Lightbulb, page: 'noveltySearch' }, // Added
        { name: 'Billing', icon: CreditCard, page: 'billing' },
        { name: 'Admin', icon: Shield, page: 'admin', adminOnly: true },
    ] : [
        { name: 'Home', href: '#home' },
        { name: 'Services', href: '#services' },
        { name: 'Blog', href: '#blog' }, // Added
        { name: 'Careers', href: '#careers' },
        { name: 'About Us', href: '#about' },
        { name: 'FAQs', href: '#faq' },
    ];

    return (
        <nav className="bg-gray-950/80 backdrop-blur-md border-b border-gray-800 sticky top-0 z-30">
            <div className="container mx-auto px-4 sm:px-6 lg:px-8">
                <div className="flex justify-between items-center h-20">
                    <div className="flex-shrink-0 flex items-center gap-2">
                        <Droplet className="w-8 h-8 text-cyan-400" />
                        <span className="text-2xl font-bold text-white">ChitraHarsha <span className="text-cyan-400">JalaAnveshan</span></span>
                    </div>
                   
                    <div className="hidden md:flex items-center space-x-6">
                        {!isDashboard && navItems.map(item => (
                            <a key={item.name} href={item.href} className="text-gray-300 hover:text-cyan-400 px-3 py-2 rounded-md text-sm font-medium transition-colors">
                                {item.name}
                            </a>
                        ))}
                         {isDashboard && navItems.map(item => (
                            <button key={item.name} onClick={() => onNavClick(item.page)} className="text-gray-300 hover:text-cyan-400 px-3 py-2 rounded-md text-sm font-medium transition-colors flex items-center gap-2">
                                <item.icon className="w-4 h-4" />
                                {item.name}
                            </button>
                        ))}
                    </div>

                    <div className="hidden md:flex items-center gap-4">
                        {!isDashboard && (
                             <button
                                onClick={onChatClick}
                                className="flex items-center gap-2 text-white bg-cyan-600 hover:bg-cyan-500 px-4 py-2 rounded-lg text-sm font-semibold transition-colors shadow-lg shadow-cyan-500/30"
                            >
                                <Bot className="w-4 h-4" />
                                AI Assistant
                            </button>
                        )}
                        <button
                            onClick={isDashboard ? onLogout : onLoginClick}
                            className="flex items-center gap-2 text-white bg-gray-700 hover:bg-gray-600 px-4 py-2 rounded-lg text-sm font-semibold transition-colors"
                        >
                            {isDashboard ? <LogOut className="w-4 h-4" /> : <LogIn className="w-4 h-4" />}
                            {isDashboard ? "Logout" : "Login / Register"}
                        </button>
                    </div>

                    <div className="md:hidden flex items-center">
                        <button
                            onClick={() => setIsMobileMenuOpen(!isMobileMenuOpen)}
                            className="text-gray-400 hover:text-white"
                        >
                            {isMobileMenuOpen ? <X className="w-6 h-6" /> : <Menu className="w-6 h-6" />}
                        </button>
                    </div>
                </div>
            </div>

            {/* Mobile Menu */}
            {isMobileMenuOpen && (
                <div className="md:hidden bg-gray-900 border-t border-gray-800">
                    <div className="px-2 pt-2 pb-3 space-y-1 sm:px-3">
                        {!isDashboard && navItems.map(item => (
                            <a key={item.name} href={item.href} onClick={() => setIsMobileMenuOpen(false)} className="text-gray-300 hover:text-cyan-400 block px-3 py-2 rounded-md text-base font-medium transition-colors">
                                {item.name}
                            </a>
                        ))}
                         {isDashboard && navItems.map(item => (
                            <button key={item.name} onClick={() => { onNavClick(item.page); setIsMobileMenuOpen(false); }} className="text-gray-300 hover:text-cyan-400 block px-3 py-2 rounded-md text-base font-medium transition-colors w-full text-left flex items-center gap-2">
                                <item.icon className="w-4 h-4" />
                                {item.name}
                            </button>
                        ))}
                    </div>
                    <div className="px-4 py-3 border-t border-gray-700 space-y-2">
                         {!isDashboard && (
                             <button
                                onClick={() => { onChatClick(); setIsMobileMenuOpen(false); }}
                                className="w-full flex items-center justify-center gap-2 text-white bg-cyan-600 hover:bg-cyan-500 px-4 py-2 rounded-lg text-sm font-semibold transition-colors shadow-lg shadow-cyan-500/30"
                            >
                                <Bot className="w-4 h-4" />
                                AI Assistant
                            </button>
                        )}
                        <button
                            onClick={isDashboard ? onLogout : () => { onLoginClick(); setIsMobileMenuOpen(false); }}
                            className="w-full flex items-center justify-center gap-2 text-white bg-gray-700 hover:bg-gray-600 px-4 py-2 rounded-lg text-sm font-semibold transition-colors"
                        >
                            {isDashboard ? <LogOut className="w-4 h-4" /> : <LogIn className="w-4 h-4" />}
                            {isDashboard ? "Logout" : "Login / Register"}
                        </button>
                    </div>
                </div>
            )}
        </nav>
    );
};

const HeroSection = ({ onLoginClick, onChatClick }) => (
    <section id="home" className="relative pt-24 pb-32 flex items-center justify-center text-center overflow-hidden">
        {/* Background Gradient */}
        <div className="absolute inset-0 -z-10 h-full w-full bg-gray-950 bg-[radial-gradient(#1e293b_1px,transparent_1px)] [background-size:32px_32px]"></div>
        <div className="absolute inset-0 -z-20 bg-gradient-to-b from-gray-900 via-transparent to-gray-950"></div>
        {/* Glowing shapes */}
        <div className="absolute top-1/4 left-1/4 w-72 h-72 bg-cyan-600 rounded-full opacity-10 filter blur-3xl animate-pulse"></div>
        <div className="absolute bottom-1/4 right-1/4 w-72 h-72 bg-indigo-600 rounded-full opacity-10 filter blur-3xl animate-pulse delay-2000"></div>

        <div className="container mx-auto px-4 sm:px-6 lg:px-8 z-10">
            <div className="max-w-4xl mx-auto">
                <span className="inline-flex items-center gap-2 rounded-full bg-cyan-900/50 border border-cyan-700 px-4 py-1 text-sm font-medium text-cyan-300">
                    <img src="https://placehold.co/16x12/png?text=🇮🇳" alt="Indian Flag" className="w-4 h-3 rounded-sm"/>
                    A "Made in India" Deep-Tech Venture
                </span>
                <h1 className="mt-6 text-4xl font-extrabold tracking-tight text-white sm:text-6xl lg:text-7xl">
                    AI-Driven Water Exploration
                </h1>
                <p className="mt-6 text-lg text-gray-300 max-w-2xl mx-auto">
                    We use cutting-edge AI/ML Models, Natural Language Processing (NLP), and green-tech drilling to unlock sustainable water resources, all in full compliance with Indian Government regulations.
                </p>
                <div className="mt-10 flex flex-wrap justify-center gap-4">
                    <button
                        onClick={onLoginClick}
                        className="px-8 py-3 bg-cyan-600 text-white text-base font-semibold rounded-lg hover:bg-cyan-500 transition-colors shadow-lg shadow-cyan-500/30"
                    >
                        Start Your Project
                    </button>
                    <button
                        onClick={onChatClick}
                        className="px-8 py-3 bg-gray-800 text-gray-200 text-base font-semibold rounded-lg hover:bg-gray-700 transition-colors"
                    >
                        Ask AI Assistant
                    </button>
                </div>
            </div>
        </div>
    </section>
);

const FeatureCard = ({ icon: Icon, title, children }) => (
    <div className="bg-gray-900 p-6 rounded-2xl border border-gray-800 shadow-xl shadow-gray-950/50 transform hover:scale-105 hover:border-cyan-700 transition-all duration-300">
        <div className="w-12 h-12 bg-cyan-900/50 text-cyan-400 rounded-lg flex items-center justify-center mb-4">
            <Icon className="w-6 h-6" />
        </div>
        <h3 className="text-xl font-bold text-white mb-2">{title}</h3>
        <p className="text-gray-400 text-sm">{children}</p>
    </div>
);

// --- UPDATED FEATURES SECTION ---
const FeaturesSection = () => (
    <section id="features" className="py-24 bg-gray-950">
        <div className="container mx-auto px-4 sm:px-6 lg:px-8">
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-8">
                <FeatureCard icon={Brain} title="Predictive AI Modeling">
                    Using machine learning and satellite data (GRACE) to identify high-potential groundwater zones before drilling.
                </FeatureCard>
                <FeatureCard icon={Shield} title="Quantum-Level Security">
                    Secured with (simulated) quantum encryption, blockchain management, and proactive dark web/malware monitoring.
                </FeatureCard>
                 <FeatureCard icon={RefreshCw} title="Auto-Updating Intelligence">
                    Our AI models and regulatory databases are auto-updated in real-time using live data and Google Search grounding.
                </FeatureCard>
                <FeatureCard icon={Feather} title="Light & Fast Architecture">
                    (Simulated) data compression and 10 Trillion SQL support provide a powerful, lightning-fast, and lightweight user experience.
                </FeatureCard>
            </div>
        </div>
    </section>
);

const ServicesSection = () => (
    <section id="services" className="py-24 bg-gray-900/70">
        <div className="container mx-auto px-4 sm:px-6 lg:px-8">
            <div className="text-center max-w-2xl mx-auto">
                <h2 className="text-3xl font-extrabold text-white sm:text-4xl">Innovative Tools for Water Exploration</h2>
                <p className="mt-4 text-lg text-gray-400">
                    From initial survey to final pump, we provide a full-stack, tech-driven solution.
                </p>
            </div>
            <div className="mt-16 grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-8">
                <ServiceItem icon={Globe} title="AI Geophysical Surveys" description="AI-enhanced analysis of seismic, resistivity, and remote sensing data to map subsurface water bodies." />
                <ServiceItem icon={Zap} title="Advanced Drilling (HDD & Sonic)" description="Utilizing Horizontal Directional Drilling (HDD) and Sonic rigs for complex, high-precision, and faster boring." />
                <ServiceItem icon={Map} title="3D Aquifer Modeling" description="Creating real-time 3D visualizations of groundwater reservoirs to optimize extraction and long-term management." />
                <ServiceItem icon={Leaf} title="Solar Pumping Solutions" description="Designing and installing high-efficiency solar-powered pumping systems for sustainable, off-grid water access." />
                <ServiceItem icon={Database} title="Managed Aquifer Recharge (MAR)" description="Implementing green-tech solutions like rainwater harvesting to actively replenish and sustain groundwater levels." />
                <ServiceItem icon={FileText} title="Full Compliance & NOC Support" description="Our expert team handles all documentation and liaison for CGWA/SGWA No Objection Certificates (NOCs)." />
            </div>
        </div>
    </section>
);

const ServiceItem = ({ icon: Icon, title, description }) => (
    <div className="flex items-start gap-4 p-4 rounded-lg hover:bg-gray-800/50 transition-colors">
        <div className="flex-shrink-0 w-10 h-10 bg-gray-800 text-cyan-400 rounded-full flex items-center justify-center">
            <Icon className="w-5 h-5" />
        </div>
        <div>
            <h4 className="text-lg font-semibold text-white">{title}</h4>
            <p className="text-gray-400 text-sm">{description}</p>
        </div>
    </div>
);

// --- *** NEW BLOG SECTION *** ---
const BlogSection = () => {
    const blogPosts = [
        {
            title: "The AI Revolution in Groundwater: How Machine Learning and 10 Trillion SQL Support are Solving India's Water Crisis",
            imageUrl: "https://placehold.co/600x400/0284c7/ffffff?text=AI+Geophysical+Analysis",
            category: "Technology",
            date: "Nov 10, 2025",
            summary: "India's water future depends on finding and managing groundwater more intelligently. This is where ChitraHarsha JalaAnveshan is pioneering a seismic shift. Traditional methods are slow and hit-or-miss. Our platform leverages advanced AI/ML models trained on vast, diverse datasets—from ISRO's remote sensing satellites to local geological surveys. This AI-driven approach allows us to see beneath the surface with unprecedented clarity... \n\nThis article (a 1500-word SEO-optimized analysis) explores how our proprietary AI, backed by a (simulated) 10 Trillion row SQL database, processes petabytes of information to create predictive models that boast over 90% accuracy. We discuss how this technology is not just innovative but essential for farmers, industries, and entire smart cities, ensuring sustainable water access while adhering to CGWA norms."
        },
        {
            title: "Beyond Drilling: Why Green Resources and CGWA Compliance are the Future of Sustainable Water Wells",
            imageUrl: "https://placehold.co/600x400/15803d/ffffff?text=Solar+Well+Pumps",
            category: "Sustainability",
            date: "Nov 1, 2025",
            summary: "Simply finding water is no longer enough. The challenge of the 21st century is managing it sustainably. At ChitraHarsha JalaAnveshan, 'green resources' are not a buzzword; they are the core of our "Made in India" business model. This in-depth (1500-word) blog post details our integrated approach, which begins *before* the drill. Our 'Jal-Sahayak' AI assistant provides instant, auto-updated guidance on Central Ground Water Authority (CGWA) regulations, ensuring every project is compliant from day one... \n\nWe then explore the hardware: solar-powered pumping systems that slash operational costs and carbon footprints, Horizontal Directional Drilling (HDD) that protects surface ecosystems, and Managed Aquifer Recharge (MAR) designs that turn rainwater harvesting into a powerful tool for replenishing the very sources we draw from. Discover the future-ready strategies that make your water source secure and environmentally responsible."
        }
    ];

    return (
        <section id="blog" className="py-24 bg-gray-950">
            <div className="container mx-auto px-4 sm:px-6 lg:px-8">
                <div className="text-center max-w-2xl mx-auto">
                    <h2 className="text-3xl font-extrabold text-white sm:text-4xl">From Our Blog</h2>
                    <p className="mt-4 text-lg text-gray-400">
                        Insights on AI, water technology, and sustainability, optimized for SEO and real-world impact.
                    </p>
                </div>
                <div className="mt-16 grid grid-cols-1 lg:grid-cols-2 gap-12">
                    {blogPosts.map(post => (
                        <div key={post.title} className="bg-gray-900 border border-gray-800 rounded-2xl overflow-hidden shadow-xl shadow-gray-950/50 flex flex-col">
                            <img src={post.imageUrl} alt={post.title} className="w-full h-64 object-cover" />
                            <div className="p-6 flex-1 flex flex-col">
                                <div className="flex items-center justify-between text-sm">
                                    <span className="text-cyan-400 font-medium">{post.category}</span>
                                    <span className="text-gray-500">{post.date}</span>
                                </div>
                                <h3 className="mt-4 text-xl font-bold text-white hover:text-cyan-300 transition-colors">
                                    <a href="#blog">{post.title}</a>
                                </h3>
                                {/* Using prose-sm to style the summary text */}
                                <div className="mt-4 text-gray-400 prose prose-invert prose-sm whitespace-pre-line">
                                    {post.summary}
                                </div>
                                <div className="mt-6 pt-4 border-t border-gray-700">
                                    <button className="text-cyan-400 font-semibold hover:text-cyan-300 transition-colors">
                                        Read Full Article &rarr;
                                    </button>
                                </div>
                            </div>
                        </div>
                    ))}
                </div>
            </div>
        </section>
    );
};
// --- END BLOG SECTION ---


// --- (COMPONENT) CAREERS (PUBLIC) ---
const CareersSection = () => {
    const [jobs, setJobs] = useState([]);
    const [isLoading, setIsLoading] = useState(true);
    const [error, setError] = useState(null);

    // This runs once to populate jobs if the collection is empty (for demo)
    useEffect(() => {
        const populateJobs = async () => {
            const jobCollectionPath = `/artifacts/${appId}/public/data/jobPostings`;
            const q = query(collection(db, jobCollectionPath));
            const querySnapshot = await getDocs(q);
            if (querySnapshot.empty) {
                console.log("Populating demo jobs...");
                const demoJobs = [
                    { title: "AI/ML Engineer - Water Modeling", location: "Bangalore, IN", department: "Technology", type: "Full-time" },
                    { title: "Senior Drilling Engineer (HDD/Sonic)", location: "Hyderabad, IN", department: "Operations", type: "Full-time" },
                    { title: "GIS Data Scientist", location: "Remote (India)", department: "Technology", type: "Contract" },
                    { title: "Compliance Officer (CGWA)", location: "Delhi, IN", department: "Legal", type: "Full-time" },
                ];
                for (const job of demoJobs) {
                    await addDoc(collection(db, jobCollectionPath), job);
                }
            }
        };
        populateJobs().catch(console.error);
    }, []);

    // This runs to listen for real-time job updates
    useEffect(() => {
        setIsLoading(true);
        const jobCollectionPath = `/artifacts/${appId}/public/data/jobPostings`;
        const q = query(collection(db, jobCollectionPath));
       
        const unsubscribe = onSnapshot(q, (querySnapshot) => {
            const jobsData = [];
            querySnapshot.forEach((doc) => {
                jobsData.push({ id: doc.id, ...doc.data() });
            });
            setJobs(jobsData);
            setIsLoading(false);
        }, (err) => {
            console.error("Error fetching jobs:", err);
            setError("Failed to load job openings.");
            setIsLoading(false);
        });

        // Cleanup listener on component unmount
        return () => unsubscribe();
    }, []);

    return (
        <section id="careers" className="py-24 bg-gray-900/70">
            <div className="container mx-auto px-4 sm:px-6 lg:px-8">
                <div className="text-center max-w-2xl mx-auto">
                    <h2 className="text-3xl font-extrabold text-white sm:text-4xl">Join Our Mission</h2>
                    <p className="mt-4 text-lg text-gray-400">
                        We're hiring experts in AI, engineering, and environmental science to build the future of water security in India.
                    </p>
                </div>
                <div className="mt-16 max-w-4xl mx-auto">
                    {isLoading && (
                        <div className="flex justify-center">
                            <Loader2 className="w-8 h-8 animate-spin text-cyan-400" />
                        </div>
                    )}
                    {error && <p className="text-center text-red-400">{error}</p>}
                    {!isLoading && !error && (
                        <div className="space-y-4">
                            {jobs.length === 0 ? (
                                <p className="text-center text-gray-500">No open positions at this time. Please check back soon.</p>
                            ) : (
                                jobs.map(job => (
                                    <div key={job.id} className="bg-gray-900 border border-gray-800 rounded-lg p-6 flex flex-col md:flex-row justify-between md:items-center shadow-lg hover:border-cyan-700 transition-colors">
                                        <div>
                                            <h3 className="text-xl font-semibold text-cyan-400">{job.title}</h3>
                                            <p className="text-gray-400 mt-1">
                                                {job.department} &bull; {job.location} &bull; {job.type}
                                            </p>
                                        </div>
                                        <button className="mt-4 md:mt-0 px-6 py-2 bg-cyan-600 text-white text-sm font-semibold rounded-lg hover:bg-cyan-500 transition-colors shadow-lg shadow-cyan-500/30 flex-shrink-0">
                                            Apply Now
                                        </button>
                                    </div>
                                ))
                            )}
                        </div>
                    )}
                </div>
            </div>
        </section>
    );
};
// --- END CAREERS ---

// --- ABOUT SECTION ---
const AboutSection = () => (
    <section id="about" className="py-24 bg-gray-950">
        <div className="container mx-auto px-4 sm:px-6 lg:px-8">
            <div className="max-w-4xl mx-auto text-center">
                <h2 className="text-3xl font-extrabold text-white sm:text-4xl">About ChitraHarsha JalaAnveshan</h2>
                {/* Updated with space-y-6 for better paragraph spacing */}
                <div className="mt-6 text-lg text-gray-300 space-y-6">
                    <p>
                        Founded on the "Made in India" principle, ChitraHarsha JalaAnveshan is a deep-tech venture dedicated to solving India's water crisis. We merge advanced AI/ML Models, Natural Language Processing (NLP), and industrial IoT with green technologies to provide sustainable, compliant, and efficient water exploration.
                    </p>
                    <p>
                        Our platform is SEO-optimized and adheres to all safe browsing standards from leading search engines to ensure secure, reliable access for all users.
                    </p>
                    <p>
                        Our mission is to ensure water security for India's agriculture, industries, and communities, adhering strictly to the policies and guidelines set forth by the Government of India.
                    </p>
                </div>
            </div>
        </div>
    </section>
);

// --- FAQ SECTION ---
const FAQSection = () => {
    const faqs = [
        {
            q: "What is ChitraHarsha JalaAnveshan?",
            a: "We are a 'Made in India' deep-tech company that uses advanced AI/ML models, NLP, and geophysical analysis to provide innovative tools for water exploration and well boring. Our mission is to ensure sustainable water resources using green technology."
        },
        {
            q: "How does the AI predictive modeling work?",
            a: "Our AI models analyze multiple data layers, including satellite imagery (like GRACE data), remote sensing data, and historical geological surveys. By identifying complex patterns, our platform can predict high-potential groundwater zones with remarkable accuracy, reducing drilling costs and environmental impact."
        },
        {
            q: "Is this compliant with Indian Government regulations?",
            a: "Absolutely. Our platform is built with a 'compliance-first' approach. Our AI Assistant ('Jal-Sahayak') is trained on the latest Central Ground Water Authority (CGWA) guidelines, and our services are designed to help you secure the necessary No Objection Certificates (NOCs) efficiently."
        },
        {
            q: "What 'green resources' and 'latest technologies' do you use?",
            a: "We integrate green-tech like solar-powered drilling rigs, biodegradable drilling fluids, and Managed Aquifer Recharge (MAR) systems. Our tech stack includes Horizontal Directional Drilling (HDD) and Sonic Drilling for minimal surface disruption."
        },
        {
            q: "How is my personal and project data secured?",
            a: "We employ multi-layered security protocols as detailed in our Privacy Policy. This includes (simulated) quantum-level encryption, blockchain data management for integrity, and proactive 24/7 monitoring for malware, phishing threats, and dark web data leaks."
        }
    ];

    return (
        <section id="faq" className="py-24 bg-gray-900/70">
            <div className="container mx-auto px-4 sm:px-6 lg:px-8">
                <div className="text-center max-w-2xl mx-auto">
                    <h2 className="text-3xl font-extrabold text-white sm:text-4xl">Frequently Asked Questions</h2>
                    <p className="mt-4 text-lg text-gray-400">
                        Your questions about our AI, technology, and compliance, answered.
                    </p>
                </div>
                <div className="mt-16 max-w-4xl mx-auto space-y-6">
                    {faqs.map((faq, index) => (
                        <div key={index} className="bg-gray-900 border border-gray-800 rounded-lg p-6 shadow-lg">
                            <h3 className="text-lg font-semibold text-cyan-400 flex items-start gap-2">
                                <HelpCircle className="w-5 h-5 flex-shrink-0 mt-1" />
                                <span>{faq.q}</span>
                            </h3>
                            <p className="text-gray-300 mt-2 pl-7">{faq.a}</p>
                        </div>
                    ))}
                </div>
            </div>
        </section>
    );
};

// --- PRIVACY POLICY SECTION ---
const PrivacyPolicySection = () => (
    <section id="privacy" className="py-24 bg-gray-950">
        <div className="container mx-auto px-4 sm:px-6 lg:px-8">
            <div className="max-w-4xl mx-auto">
                <h2 className="text-3xl font-extrabold text-white sm:text-4xl text-center">Privacy Policy</h2>
                <div className="mt-12 prose prose-invert prose-lg max-w-none text-gray-300 prose-p:my-6 prose-headings:text-cyan-400">
                    <p>Your privacy is critically important to us. ChitraHarsha JalaAnveshan, a "Made in India" venture, is built on a foundation of trust, security, and compliance with all Government of India regulations.</p>
                   
                    <h3>1. Data We Collect</h3>
                    <p>We collect information you provide directly during registration (as detailed in our registration form, including name, contact, and verification details) and project data you upload (such as geological surveys, site coordinates, and water quality reports).</p>

                    <h3>2. How We Use Your Data</h3>
                    <p>Your data is used to provide and improve our services, including:</p>
                    <ul className="list-disc pl-6">
                        <li>Powering our AI/ML models to provide you with accurate water exploration predictions.</li>
                        <li>Training our NLP assistant ('Jal-Sahayak') to understand your project-specific queries.</li>
                        <li>Processing transactions through "The ChitraHarsha VPK Pay" (UPI & Crypto).</li>
                        <li>Ensuring compliance with legal obligations and CGWA reporting.</li>
                    </ul>

                    <h3>3. Our Multi-Layered Security Protocol</h3>
                    <p>We take security beyond industry standards. Our (simulated) protocol includes:</p>
                    <ul className="list-disc pl-6">
                        <li><strong>Quantum-Level Encryption:</strong> All data, at rest and in transit, is protected using next-generation encryption standards.</li>
                        <li><strong>Blockchain Management:</strong> Project data integrity is secured using a private blockchain, making your reports tamper-proof.</li>
                        <li><strong>Proactive Threat Monitoring:</strong> Our systems actively scan for malware, phishing attempts, and perform (simulated) dark web monitoring to ensure your credentials are not compromised.</li>
                    </ul>

                    <h3>4. Data Storage</h3>
                    <p>All data is stored on secure cloud databases (supporting both Google Cloud and Indian Government-based cloud infrastructure) with strict access controls, adhering to all data localization and sovereignty laws of India.</p>
                </div>
            </div>
        </div>
    </section>
);

// --- TERMS SECTION ---
const TermsSection = () => (
    <section id="terms" className="py-24 bg-gray-900/70">
        <div className="container mx-auto px-4 sm:px-6 lg:px-8">
            <div className="max-w-4xl mx-auto">
                <h2 className="text-3xl font-extrabold text-white sm:text-4xl text-center">Terms & Conditions</h2>
                <div className="mt-12 prose prose-invert prose-lg max-w-none text-gray-300 prose-p:my-6 prose-headings:text-cyan-400">
                    <h3>1. Acceptance of Terms</h3>
                    <p>By accessing or using the ChitraHarsha JalaAnveshan platform, you agree to be bound by these Terms & Conditions and our Privacy Policy. If you do not agree, do not use our services.</p>

                    <h3>2. Description of Service</h3>
                    <p>We provide a "Freemium" service model. Basic services, including access to our AI Assistant, are free. Advanced features, such as 3D Aquifer Modeling, 10 Trillion Row SQL Database support, and detailed compliance report generation, require a paid subscription.</p>

                    <h3>3. User Registration and Conduct</h3>
                    <p>You agree to provide accurate and complete information during the registration process (as detailed in our user/job registration forms). You are responsible for maintaining the confidentiality of your passkey and account. You agree to use the service only for lawful purposes and in accordance with all Indian Government rules and regulations.</p>

                    <h3>4. Disclaimers</h3>
                    <p>Our AI-driven predictions and analysis are provided for informational purposes only. While we strive for the highest accuracy, ChitraHarsha JalaAnveshan is not liable for any financial losses or damages resulting from decisions made based on our data. All drilling and exploration activities should be conducted in accordance with engineering best practices and relevant laws.</p>
                </div>
            </div>
        </div>
    </section>
);


// --- FOOTER ---
const Footer = () => (
    <footer className="bg-gray-950 border-t border-gray-800">
        <div className="container mx-auto px-4 sm:px-6 lg:px-8 py-12">
            <div className="flex flex-col md:flex-row justify-between items-center">
                <div className="flex items-center gap-2">
                    <Droplet className="w-6 h-6 text-cyan-400" />
                    <span className="text-lg font-bold text-white">ChitraHarsha <span className="text-cyan-400">JalaAnveshan</span></span>
                </div>
                <div className="flex flex-wrap justify-center gap-x-6 gap-y-2 mt-4 md:mt-0">
                    <a href="#blog" className="text-sm text-gray-400 hover:text-white">Blog</a>
                    <a href="#privacy" className="text-sm text-gray-400 hover:text-white">Privacy Policy</a>
                    <a href="#terms" className="text-sm text-gray-400 hover:text-white">Terms & Conditions</a>
                    <a href="#faq" className="text-sm text-gray-400 hover:text-white">FAQs</a>
                </div>
            </div>
            <p className="mt-8 text-center text-sm text-gray-500">
                &copy; {new Date().getFullYear()} ChitraHarshaVPK Ventures Pvt. Ltd. All rights reserved.
            </p>
            {/* --- NEW LEGAL TEXT --- */}
            <p className="mt-2 text-center text-xs text-gray-600">
                This platform and its content are protected by copyright, trademark, and other laws. All features, including the "Jal-Sahayak" AI and "Novelty Search" engine, are proprietary, patentable innovations of ChitraHarshaVPK Ventures.
            </p>
        </div>
    </footer>
);
// --- END LANDING PAGE ---


// --- (COMPONENT) DASHBOARD (LOGGED-IN) ---
const Dashboard = ({ user, onLogout }) => {
    const [page, setPage] = useState('home'); // home, projects, ai, billing, admin
   
    // Simulating user role from profile
    const isAdmin = user?.role === 'admin' || user?.email?.includes('admin'); // Demo admin logic
   
    const renderPage = () => {
        switch (page) {
            case 'home':
                return <DashboardHome user={user} />;
            case 'projects':
                return <ProjectsPage />;
            case 'ai':
                return <AiAssistantPage />;
            case 'noveltySearch': // --- NEW PAGE ---
                return <NoveltySearchPage />;
            case 'billing':
                return <BillingPage />;
            case 'admin':
                return isAdmin ? <AdminPage /> : <DashboardHome user={user} />;
            default:
                return <DashboardHome user={user} />;
        }
    };

    return (
        <div className="flex h-screen bg-gray-950 text-gray-200 font-inter">
            {/* Sidebar */}
            <nav className="hidden md:flex flex-col w-64 bg-gray-900 border-r border-gray-800">
                <div className="flex items-center gap-2 h-20 px-6 border-b border-gray-800">
                    <Droplet className="w-8 h-8 text-cyan-400" />
                    <span className="text-xl font-bold text-white">CH <span className="text-cyan-400">Jala</span></span>
                </div>
                <div className="flex-1 overflow-y-auto">
                    <DashboardNavButton icon={Home} label="Dashboard" isActive={page === 'home'} onClick={() => setPage('home')} />
                    <DashboardNavButton icon={Map} label="My Projects" isActive={page === 'projects'} onClick={() => setPage('projects')} />
                    <DashboardNavButton icon={Bot} label="AI Assistant" isActive={page === 'ai'} onClick={() => setPage('ai')} />
                    <DashboardNavButton icon={Lightbulb} label="Novelty Search" isActive={page === 'noveltySearch'} onClick={() => setPage('noveltySearch')} />
                    <DashboardNavButton icon={CreditCard} label="Billing & Payments" isActive={page === 'billing'} onClick={() => setPage('billing')} />
                    {isAdmin && (
                        <DashboardNavButton icon={Shield} label="Admin Panel" isActive={page === 'admin'} onClick={() => setPage('admin')} />
                    )}
                </div>
                <div className="p-4 border-t border-gray-800">
                     <button
                        onClick={onLogout}
                        className="w-full flex items-center justify-center gap-2 text-white bg-gray-700 hover:bg-gray-600 px-4 py-3 rounded-lg text-sm font-semibold transition-colors"
                    >
                        <LogOut className="w-4 h-4" />
                        Logout
                    </button>
                </div>
            </nav>
           
            {/* Main Content */}
            <div className="flex-1 flex flex-col overflow-hidden">
                <header className="md:hidden bg-gray-900 border-b border-gray-800 h-20 flex items-center justify-between px-4">
                     <div className="flex items-center gap-2">
                        <Droplet className="w-8 h-8 text-cyan-400" />
                        <span className="text-xl font-bold text-white">CH <span className="text-cyan-400">Jala</span></span>
                    </div>
                    {/* Mobile menu button would go here */}
                    <button
                        onClick={onLogout}
                        className="flex items-center gap-2 text-white bg-gray-700 hover:bg-gray-600 px-3 py-2 rounded-lg text-sm font-semibold transition-colors"
                    >
                        <LogOut className="w-4 h-4" />
                    </button>
                </header>
                <main className="flex-1 overflow-y-auto p-6 md:p-10">
                    {renderPage()}
                </main>
            </div>
        </div>
    );
};

const DashboardNavButton = ({ icon: Icon, label, isActive, onClick }) => (
    <button
        onClick={onClick}
        className={`flex items-center gap-3 px-6 py-4 w-full text-left transition-colors ${
            isActive
                ? 'bg-cyan-900/50 text-cyan-300 border-r-4 border-cyan-400'
                : 'text-gray-400 hover:bg-gray-800/50 hover:text-gray-200'
        }`}
    >
        <Icon className="w-5 h-5" />
        <span className="font-medium">{label}</span>
    </button>
);

// --- Dashboard Sub-Pages (Simulations) ---

const DashboardHome = ({ user }) => (
    <div>
        <h1 className="text-3xl font-bold text-white">Welcome, {user?.fullName || 'User'}!</h1>
        <p className="text-lg text-gray-400 mt-2">Here's your project overview.</p>
       
        <div className="mt-8 grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {/* Virtual ID Card (from PDF) */}
            <div className="bg-gray-900 p-6 rounded-2xl border border-gray-800 shadow-xl shadow-gray-950/50 col-span-1 md:col-span-2">
                <h3 className="text-xl font-bold text-white mb-4">Virtual ID Card</h3>
                <div className="bg-gradient-to-br from-cyan-800 to-indigo-900 p-6 rounded-lg flex justify-between items-start">
                    <div>
                        <p className="text-sm text-cyan-200">Name</p>
                        <p className="text-2xl font-semibold text-white">{user?.fullName}</p>
                        <p className="text-sm text-cyan-200 mt-4">Virtual ID</p>
                        <p className="text-lg font-mono text-white">{user?.virtualId}</p>
                        <p className="text-sm text-cyan-200 mt-4">Status</p>
                        <p className="text-lg font-semibold text-white">{user?.jobRole || 'Client Account (Freemium)'}</p>
                    </div>
                     <div className="flex flex-col items-center">
                        <Droplet className="w-10 h-10 text-white" />
                        <p className="text-xs font-bold text-white mt-1">CH Jala</p>
                         <div className="w-24 h-24 bg-white p-2 rounded-lg mt-4">
                            <img src={`https://placehold.co/150x150/ffffff/000000?text=${user?.virtualId}`} alt="QR Code" className="w-full h-full object-cover" />
                        </div>
                    </div>
                </div>
            </div>
           
             <div className="bg-gray-900 p-6 rounded-2xl border border-gray-800 shadow-xl shadow-gray-950/50">
                <h3 className="text-xl font-bold text-white mb-4">Quick Actions</h3>
                <div className="space-y-3">
                    <button className="w-full p-3 bg-cyan-600 text-white rounded-lg font-semibold hover:bg-cyan-500 transition-colors">Start New Project</button>
                    <button className="w-full p-3 bg-gray-700 text-gray-200 rounded-lg font-semibold hover:bg-gray-600 transition-colors">View Compliance Docs</button>
                    <button className="w-full p-3 bg-gray-700 text-gray-200 rounded-lg font-semibold hover:bg-gray-600 transition-colors">Contact Support</button>
                </div>
            </div>
        </div>
    </div>
);

const ProjectsPage = () => (
     <div>
        <h1 className="text-3xl font-bold text-white">My Projects</h1>
        <p className="text-lg text-gray-400 mt-2">Manage your water exploration projects.</p>
        <p className="text-center text-gray-500 mt-20">No active projects. Start one from the dashboard!</p>
        {/* A real app would list projects from Firestore here */}
    </div>
);

const AiAssistantPage = () => (
    <div className="h-full">
        <h1 className="text-3xl font-bold text-white mb-2">AI Assistant 'Jal-Sahayak'</h1>
        <p className="text-lg text-gray-400 mt-2 mb-6">Ask me anything about your projects, our technology, or CGWA regulations.</p>
        {/* We embed the chat component here, but without the modal overlay */}
        <div className="relative bg-gray-900 border border-cyan-500/30 rounded-2xl shadow-2xl shadow-cyan-500/20 w-full h-[70vh] flex flex-col overflow-hidden">
            <AiChatAssistant onClose={() => {}} /> {/* Pass a dummy onClose */}
        </div>
    </div>
);

// --- *** NEW NOVELTY SEARCH PAGE (GOOGLE SCHOLAR-LIKE) *** ---
const NoveltySearchPage = () => (
    <div>
        <h1 className="text-3xl font-bold text-white">Jal-Anveshan Novelty Search</h1>
        <p className="text-lg text-gray-400 mt-2">Analyze your innovative ideas against global research databases.</p>
       
        <div className="relative mt-10 max-w-4xl mx-auto">
            {/* Blurred background content (what the user would see) */}
            <div className="blur-md space-y-4">
                <textarea
                    className="w-full p-4 bg-gray-800 border border-gray-700 rounded-lg text-white text-lg"
                    rows="5"
                    placeholder="Describe your innovative idea here... e.g., 'A self-cleaning rainwater harvesting filter using sonic vibrations and an AI sensor...'"
                    disabled
                ></textarea>
                <button
                    className="w-full p-3 bg-cyan-600 text-white rounded-lg font-semibold transition-colors shadow-lg shadow-cyan-500/30 text-lg"
                    disabled
                >
                    Analyze Novelty & Patentability
                </button>
                <div className="bg-gray-900 p-6 rounded-2xl border border-gray-800">
                    <h3 className="text-xl font-bold text-white">Analysis Results</h3>
                    <p className="text-gray-500 mt-4">Your detailed analysis will appear here, showing existing patents, similar research papers, and a novelty score.</p>
                </div>
            </div>
           
            {/* "Pro Feature" Lock Overlay */}
            <div className="absolute inset-0 bg-black/70 backdrop-blur-sm flex flex-col items-center justify-center p-8 rounded-2xl text-center">
                <div className="w-16 h-16 bg-yellow-900/50 text-yellow-400 rounded-full flex items-center justify-center mb-6">
                    <Lock className="w-8 h-8" />
                </div>
                <h2 className="text-3xl font-bold text-white">This is a Pro Feature</h2>
                <p className="text-lg text-gray-300 mt-4 max-w-md">
                    Upgrade to our Pro plan to access the **Novelty Search Engine**, 10 Trillion SQL support, and advanced 3D aquifer modeling.
                </p>
                <button className="mt-8 px-8 py-3 bg-cyan-600 text-white text-base font-semibold rounded-lg hover:bg-cyan-500 transition-colors shadow-lg shadow-cyan-500/30">
                    Upgrade Your Plan
                </button>
            </div>
        </div>
    </div>
);


// --- (COMPONENT) CURRENCY CONVERTER ---
const CurrencyConverter = () => {
    const [amount, setAmount] = useState(1000);
    const [fromCurrency, setFromCurrency] = useState('INR');
    const [toCurrency, setToCurrency] = useState('USD');
    const [rates, setRates] = useState(null);
    const [convertedAmount, setConvertedAmount] = useState(null);
    const [isLoading, setIsLoading] = useState(false);
    const [currencies, setCurrencies] = useState(['INR', 'USD']); // Default

    const mockCryptoRate = 1.25; // Mock 1 CHC = 1.25 USD

    useEffect(() => {
        const fetchRates = async () => {
            setIsLoading(true);
            try {
                // Fetch rates relative to USD
                const response = await fetch('https://api.frankfurter.app/latest?from=USD&to=INR,EUR,GBP,JPY,AUD,CAD,CHF');
                if (!response.ok) throw new Error('Failed to fetch rates');
                const data = await response.json();
               
                // Add USD base and mock CHC
                const allRates = {
                    ...data.rates,
                    'USD': 1,
                    'CHC': 1 / mockCryptoRate // CHC rate relative to USD
                };
               
                setRates(allRates);
                // Add CHC to the list of currencies
                setCurrencies(['USD', ...Object.keys(data.rates), 'CHC']);
            } catch (error) {
                console.error("Error fetching currency rates:", error);
                // Set mock data on failure
                setRates({ 'USD': 1, 'INR': 83.50, 'EUR': 0.92, 'GBP': 0.79, 'JPY': 154.0, 'CHC': (1 / mockCryptoRate) });
                setCurrencies(['USD', 'INR', 'EUR', 'GBP', 'JPY', 'CHC']);
            } finally {
                setIsLoading(false);
            }
        };
        fetchRates();
    }, []); // Runs once on component mount

    const calculateConversion = useCallback(() => {
        if (!rates) return;

        try {
            // All rates are relative to USD, so convert `from` to USD, then USD to `to`.
            const amountInUsd = amount / (rates[fromCurrency] || 1);
            const finalAmount = amountInUsd * (rates[toCurrency] || 1);
           
            setConvertedAmount(finalAmount.toFixed(4));
        } catch (e) {
            console.error("Conversion error:", e);
            setConvertedAmount("Error");
        }
    }, [amount, fromCurrency, toCurrency, rates]);

    useEffect(() => {
        // Recalculate whenever inputs change
        calculateConversion();
    }, [calculateConversion]);

    const handleSwap = () => {
        setFromCurrency(toCurrency);
        setToCurrency(fromCurrency);
    };

    const CurrencySelect = ({ value, onChange, disabled }) => (
        <select
            value={value}
            onChange={onChange}
            disabled={disabled}
            className="w-full p-3 bg-gray-800 border border-gray-700 rounded-lg text-white focus:outline-none focus:ring-2 focus:ring-cyan-500"
        >
            {currencies.map(c => (
                <option key={c} value={c}>{c}</option>
            ))}
        </select>
    );

    return (
        <div className="bg-gray-900 p-6 rounded-2xl border border-gray-800 shadow-xl shadow-gray-950/50 mt-6">
            <h3 className="text-xl font-bold text-white mb-4">Live Currency Conversion</h3>
            {isLoading ? (
                <div className="flex justify-center items-center h-24">
                    <Loader2 className="w-6 h-6 animate-spin text-cyan-400" />
                    <p className="ml-3 text-gray-400">Fetching Live Rates...</p>
                </div>
            ) : (
                <div className="space-y-4">
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                        <div>
                            <label className="text-sm font-medium text-gray-400">Amount</label>
                            <input
                                type="number"
                                value={amount}
                                onChange={(e) => setAmount(Number(e.target.value) || 0)}
                                className="w-full p-3 bg-gray-800 border border-gray-700 rounded-lg text-white focus:outline-none focus:ring-2 focus:ring-cyan-500"
                            />
                        </div>
                        <div>
                            <label className="text-sm font-medium text-gray-400">From</label>
                            <CurrencySelect value={fromCurrency} onChange={(e) => setFromCurrency(e.target.value)} disabled={!rates} />
                        </div>
                    </div>
                    <div className="flex justify-center">
                        <button onClick={handleSwap} className="p-2 bg-gray-700 rounded-full text-cyan-400 hover:bg-gray-600 transition-colors">
                            <Repeat className="w-5 h-5" />
                        </button>
                    </div>
                    <div>
                        <label className="text-sm font-medium text-gray-400">To</label>
                        <CurrencySelect value={toCurrency} onChange={(e) => setToCurrency(e.target.value)} disabled={!rates} />
                    </div>
                    <div className="pt-4 border-t border-gray-700">
                        <p className="text-gray-400">Converted Amount:</p>
                        <p className="text-3xl font-bold text-cyan-400">
                            {convertedAmount ? `${convertedAmount} ${toCurrency}` : '...'}
                        </p>
                    </div>
                </div>
            )}
        </div>
    );
};
// --- END CURRENCY CONVERTER ---

// Simulates the payment/billing page from the PDF
const BillingPage = () => (
    <div>
        <h1 className="text-3xl font-bold text-white">Billing & Payments</h1>
        <p className="text-lg text-gray-400 mt-2">Manage your subscriptions and transactions.</p>
       
        <div className="mt-8 max-w-2xl">
             <div className="bg-gray-900 p-6 rounded-2xl border border-gray-800 shadow-xl shadow-gray-950/50">
                <h3 className="text-xl font-bold text-white mb-1">Your Plan: Freemium</h3>
                <p className="text-gray-400 mb-4">Upgrade to Pro for the Novelty Search Engine, 3D Modeling, and 10 Trillion Row SQL Support.</p>
                <button className="w-full p-3 bg-cyan-600 text-white rounded-lg font-semibold hover:bg-cyan-500 transition-colors shadow-lg shadow-cyan-500/30">Upgrade Plan</button>
            </div>
           
            <div className="bg-gray-900 p-6 rounded-2xl border border-gray-800 shadow-xl shadow-gray-950/50 mt-6">
                <h3 className="text-xl font-bold text-white mb-4">Make a Payment</h3>
                <p className="text-gray-400 mb-4">Select your preferred payment method:</p>
                <div className="space-y-4">
                     <button className="w-full p-4 bg-gray-800 border border-gray-700 rounded-lg font-semibold hover:bg-gray-700 transition-colors flex items-center justify-center gap-3">
                        <CreditCard className="w-6 h-6 text-cyan-400" />
                        The ChitraHarsha VPK Pay (UPI)
                    </button>
                     <button className="w-full p-4 bg-gray-800 border border-gray-700 rounded-lg font-semibold hover:bg-gray-700 transition-colors flex items-center justify-center gap-3">
                        <Bitcoin className="w-6 h-6 text-yellow-400" />
                        Pay with Cryptocurrency (CHC)
                    </button>
                </div>
            </div>

            <CurrencyConverter />
        </div>
    </div>
);

// Simulates the admin panel from the PDF
const AdminPage = () => (
    <div>
        <h1 className="text-3xl font-bold text-white">Admin Panel</h1>
        <p className="text-lg text-gray-400 mt-2">Manage company resources (simulation).</p>
       
         <div className="mt-8 grid grid-cols-1 md:grid-cols-2 gap-6">
             <div className="bg-gray-900 p-6 rounded-2xl border border-gray-800 shadow-xl shadow-gray-950/50">
                <h3 className="text-xl font-bold text-white mb-4">Employee Management</h3>
                <p className="text-gray-400">Total Employees: <span className="text-white font-bold">330</span> (from PDF)</p>
                <button className="w-full mt-4 p-3 bg-gray-700 text-gray-200 rounded-lg font-semibold hover:bg-gray-600 transition-colors">View Departments</button>
            </div>
             <div className="bg-gray-900 p-6 rounded-2xl border border-gray-800 shadow-xl shadow-gray-950/50">
                <h3 className="text-xl font-bold text-white mb-4">Budget Overview (from PDF)</h3>
                <p className="text-gray-400">Monthly Employee Budget:</p>
                <p className="text-3xl font-bold text-cyan-400">₹ 2.26 Crore</p>
                <p className="text-gray-400 mt-2">Annual Employee Budget:</p>
                <p className="text-3xl font-bold text-cyan-400">₹ 27.12 Crore</p>
                <button className="w-full mt-4 p-3 bg-cyan-600 text-white rounded-lg font-semibold hover:bg-cyan-500 transition-colors">Run Payroll (Demo)</button>
            </div>
         </div>
    </div>
);
// --- END DASHBOARD ---


// --- (COMPONENT) MAIN APP ---
export default function App() {
    const [isAuthReady, setIsAuthReady] = useState(false);
    const [userId, setUserId] = useState(null);
    const [userProfile, setUserProfile] = useState(null);
    const [showLoginModal, setShowLoginModal] = useState(false);
    const [showChatModal, setShowChatModal] = useState(false);

    // Effect for handling authentication
    useEffect(() => {
        const unsubscribe = onAuthStateChanged(auth, async (user) => {
            if (user) {
                // User is signed in
                setUserId(user.uid);
                // Fetch user profile from Firestore
                const userProfilePath = `/artifacts/${appId}/users/${user.uid}/profile`;
                const docSnap = await getDoc(doc(db, userProfilePath));
                if (docSnap.exists()) {
                    setUserProfile(docSnap.data());
                } else {
                    // No profile, but user is auth'd. Could be first-time anonymous.
                    setUserProfile(null);
                }
            } else {
                // User is signed out or not yet signed in
                setUserId(null);
                setUserProfile(null);
                // Try to sign in anonymously or with token
                const attemptSignIn = async () => {
                    try {
                        if (typeof __initial_auth_token !== 'undefined' && __initial_auth_token) {
                            await signInWithCustomToken(auth, __initial_auth_token);
                        } else {
                            await signInAnonymously(auth);
                        }
                    } catch (error) {
                        console.error("Sign-in error:", error);
                    } finally {
                        setIsAuthReady(true);
                    }
                };
                attemptSignIn();
            }
            // Only set AuthReady *after* the first onAuthStateChanged event
            if (!isAuthReady) {
                setIsAuthReady(true);
            }
        });

        // Cleanup subscription on unmount
        return () => unsubscribe();
    }, [isAuthReady]); // Dependency on isAuthReady ensures it only runs auth logic once

    const handleLoginSuccess = (profile) => {
        setUserProfile(profile);
        setUserId(auth.currentUser.uid); // Ensure userId is set
        setShowLoginModal(false);
    };

    const handleLogout = async () => {
        try {
            await signOut(auth);
            // Auth state listener will handle setting user/profile to null
            // and then sign in anonymously again.
        } catch (error) {
            console.error("Logout error:", error);
        }
    };

    // Show loading spinner until auth state is confirmed
    if (!isAuthReady) {
        return (
            <div className="bg-gray-950 w-full h-screen flex flex-col items-center justify-center text-white">
                <Loader2 className="w-12 h-12 animate-spin text-cyan-500" />
                <p className="mt-4 text-lg">Initializing Secure Connection...</p>
            </div>
        );
    }
   
    return (
        <div className="font-inter">
            {/* Show Dashboard if user is logged in (has a profile) */}
            {userId && userProfile ? (
                <Dashboard user={userProfile} onLogout={handleLogout} />
            ) : (
                /* Show Landing Page if user is not logged in (no profile) */
                <LandingPage
                    onLoginClick={() => setShowLoginModal(true)}
                    onChatClick={() => setShowChatModal(true)}
                />
            )}

            {/* Modals */}
            {showLoginModal && (
                <LoginModal
                    onClose={() => setShowLoginModal(false)}
                    onLoginSuccess={handleLoginSuccess}
                />
            )}
           
            {showChatModal && (
                <AiChatAssistant onClose={() => setShowChatModal(false)} />
            )}
        </div>
    );
}