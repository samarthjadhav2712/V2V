// src/App.jsx
import { BrowserRouter, Routes, Route, Navigate } from "react-router-dom";
import LandingPage from "./pages/Landingpage";
import ChatPage    from "./pages/Chatpage";

export default function App() {
  return (
    <BrowserRouter>
      <Routes>
        <Route path="/"     element={<LandingPage />} />
        <Route path="/chat" element={<ChatPage />} />
        {/* catch-all */}
        <Route path="*"     element={<Navigate to="/" />} />
      </Routes>
    </BrowserRouter>
  );
}