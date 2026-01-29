import * as React from "react"
import { useState, useEffect } from "react"
import { Link } from "react-router-dom"
import api from "../lib/api"
import { Button } from "./ui/button"
import { Input } from "./ui/input"
import { Card, CardHeader, CardTitle, CardContent } from "./ui/card"
import { Plus, ArrowRight } from "lucide-react"

export function ProjectList() {
    const [projects, setProjects] = useState([])
    const [newProjectName, setNewProjectName] = useState("")

    const fetchProjects = React.useCallback(async () => {
        try {
            const response = await api.get("/projects/")
            setProjects(response.data)
        } catch (error) {
            console.error("Failed to fetch projects:", error)
        }
    }, [])

    useEffect(() => {
        let cancelled = false
        api.get("/projects/")
            .then(res => { if (!cancelled) setProjects(res.data) })
            .catch(err => { if (!cancelled) console.error("Failed to fetch projects:", err) })
        return () => { cancelled = true }
    }, [])

    async function createProject(e) {
        e.preventDefault()
        if (!newProjectName) return

        try {
            await api.post("/projects/", { name: newProjectName })
            setNewProjectName("")
            fetchProjects()
        } catch (error) {
            console.error("Failed to create project:", error)
            if (error.response && error.response.data && error.response.data.detail) {
                alert(`Error: ${error.response.data.detail}`)
            } else if (error.message) {
                alert(`System Error: ${error.message}. Is the backend running?`)
            } else {
                alert("Failed to create project. Please try again.")
            }
        }
    }

    return (
        <div className="space-y-8 animate-in fade-in duration-500">
            <div>
                <h1 className="page-heading mb-2">Projects</h1>
                <p className="page-subtitle">Create projects, add snippets and experiments, then run prompts with your context.</p>
            </div>

            <Card className="border-border bg-card shadow-sm">
                <CardHeader className="pb-4">
                    <CardTitle className="text-xl font-semibold">Create project</CardTitle>
                    <p className="text-sm text-muted-foreground">Give your project a name to get started.</p>
                </CardHeader>
                <CardContent>
                    <form onSubmit={createProject} className="flex gap-4">
                        <Input
                            placeholder="Project name (e.g. Support Bot)"
                            value={newProjectName}
                            onChange={(e) => setNewProjectName(e.target.value)}
                            className="flex-1 max-w-md"
                        />
                        <Button type="submit">
                            <Plus className="mr-2 h-4 w-4" /> Create Project
                        </Button>
                    </form>
                </CardContent>
            </Card>

            <div>
                <h2 className="text-lg font-semibold mb-4">Your projects</h2>
                <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
                    {projects.map((project) => (
                        <Link key={project.id} to={`/projects/${project.id}`} className="block h-full group">
                            <Card className="h-full border-border bg-card hover:bg-accent/50 transition-colors">
                                <CardHeader className="flex flex-row items-center justify-between pb-2">
                                    <CardTitle className="text-lg font-medium group-hover:text-primary transition-colors">{project.name}</CardTitle>
                                    <ArrowRight className="h-4 w-4 text-muted-foreground group-hover:translate-x-1 transition-transform" />
                                </CardHeader>
                                <CardContent>
                                    <p className="text-sm text-muted-foreground">
                                        {project.experiments?.length ?? 0} experiments
                                    </p>
                                    <p className="text-xs text-muted-foreground/60 mt-2">
                                        Created {new Date(project.created_at).toLocaleDateString()}
                                    </p>
                                </CardContent>
                            </Card>
                        </Link>
                    ))}
                    {projects.length === 0 && (
                        <div className="col-span-full py-12 text-center border rounded-lg border-dashed">
                            <p className="text-muted-foreground">No projects yet</p>
                        </div>
                    )}
                </div>
            </div>
        </div>
    )
}
