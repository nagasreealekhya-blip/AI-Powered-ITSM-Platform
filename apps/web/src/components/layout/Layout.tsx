import React from "react";
import { Outlet, useLocation } from "react-router-dom";
import { Sidebar } from "./Sidebar";
import { Navbar } from "./Sidebar";
import { ChatbotWidget } from "../incidents/ChatbotWidget";

export function Layout() {
  const [isSidebarOpen, setIsSidebarOpen] = React.useState(false);
  const [isDark, setIsDark] = React.useState(false);
  const location = useLocation();

  // Close sidebar on route change
  React.useEffect(() => {
    setIsSidebarOpen(false);
  }, [location.pathname]);

  // Toggle dark mode
  const toggleDarkMode = () => {
    const newValue = !isDark;
    setIsDark(newValue);
    if (newValue) {
      document.documentElement.classList.add("dark");
      localStorage.setItem("theme", "dark");
    } else {
      document.documentElement.classList.remove("dark");
      localStorage.setItem("theme", "light");
    }
  };

  // Initialize theme from localStorage or system preference
  React.useEffect(() => {
    const savedTheme = localStorage.getItem("theme");
    const systemDark = window.matchMedia(
      "(prefers-color-scheme: dark)",
    ).matches;
    const shouldBeDark = savedTheme ? savedTheme === "dark" : systemDark;
    if (shouldBeDark) {
      setIsDark(true);
      document.documentElement.classList.add("dark");
    }
  }, []);

  return (
    <div className="min-h-screen bg-gray-50 dark:bg-gray-900 text-gray-900 dark:text-gray-100 transition-colors duration-300">
      <a href="#main-content" className="skip-link">
        Skip to main content
      </a>
      <Sidebar isOpen={isSidebarOpen} onClose={() => setIsSidebarOpen(false)} />
      <Navbar
        setIsSidebarOpen={setIsSidebarOpen}
        isDark={isDark}
        toggleDarkMode={toggleDarkMode}
      />
      <main
        id="main-content"
        role="main"
        aria-label="Main content"
        className="pt-12 px-4 sm:px-6 lg:px-8"
      >
        <Outlet />
      </main>
      <ChatbotWidget />
    </div>
  );
}
