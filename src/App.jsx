import { BrowserRouter, Routes, Route, Link } from 'react-router-dom';
import LandingPage from './pages/Landingpage';
import Chat from './pages/Chatpage';

export default function App() {
  return (
    <BrowserRouter>
      <Routes>
        <Route path="/" element={<LandingPage/>} />
        <Route path="/chat" element={<Chat/>} />
      </Routes>
    </BrowserRouter>
  );
}