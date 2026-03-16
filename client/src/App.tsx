import { Routes, Route, Link, useLocation } from "react-router-dom";
import Dashboard from "./components/Dashboard.tsx";
import InstancePage from "./components/InstancePage.tsx";
import InstanceForm from "./components/InstanceForm.tsx";
import SettingsPage from "./components/SettingsPage.tsx";
import ProfilesPage from "./components/ProfilesPage.tsx";
import ProfileEditor from "./components/ProfileEditor.tsx";

const navLinks = [
  { to: "/", label: "Dashboard" },
  { to: "/profiles", label: "Profiles" },
  { to: "/settings", label: "Settings" },
];

export default function App() {
  const location = useLocation();

  return (
    <div className="min-h-screen flex flex-col">
      <header className="border-b border-gray-800 bg-gray-900">
        <div className="max-w-7xl mx-auto px-4 py-3 flex items-center gap-6">
          <Link to="/" className="text-lg font-bold text-white">
            Agent Manager
          </Link>
          <nav className="flex gap-4">
            {navLinks.map((link) => (
              <Link
                key={link.to}
                to={link.to}
                className={`text-sm ${
                  location.pathname === link.to
                    ? "text-blue-400"
                    : "text-gray-400 hover:text-gray-200"
                }`}
              >
                {link.label}
              </Link>
            ))}
          </nav>
        </div>
      </header>
      <main className="flex-1 min-h-0 overflow-hidden">
        <Routes>
          <Route path="/" element={<Dashboard />} />
          <Route path="/instances/new" element={<InstanceForm />} />
          <Route path="/instances/:id" element={<InstancePage />} />
          <Route path="/profiles" element={<ProfilesPage />} />
          <Route path="/profiles/new" element={<ProfileEditor />} />
          <Route path="/profiles/:dirName" element={<ProfileEditor />} />
          <Route path="/settings" element={<SettingsPage />} />
        </Routes>
      </main>
    </div>
  );
}
