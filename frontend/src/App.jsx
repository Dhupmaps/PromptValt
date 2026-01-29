import { BrowserRouter as Router, Routes, Route, Link, Outlet } from "react-router-dom";
import { ProjectList } from "./components/ProjectList";
import { ExperimentView } from "./components/ExperimentView";
import "./App.css";

function App() {
  return (
    <Router>
      <div className="min-h-screen text-foreground bg-background font-sans antialiased">
        <header className="sticky top-0 z-50 w-full border-b border-border/40 bg-background/95 backdrop-blur supports-[backdrop-filter]:bg-background/60">
          <div className="container-app py-4 flex items-center justify-between">
            <Link to="/" className="text-lg font-bold tracking-tight">PromptVault</Link>
          </div>
        </header>
        <main className="container-app py-8">
          <Routes>
            <Route path="/" element={<ProjectList />} />
            <Route path="/projects/:projectId" element={<ExperimentView />} />
          </Routes>
        </main>
      </div>
    </Router>
  );
}

export default App;
