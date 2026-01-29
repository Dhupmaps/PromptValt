import * as React from "react"
import { useState, useEffect } from "react"
import { useParams, Link } from "react-router-dom"
import api from "../lib/api"
import { Button } from "./ui/button"
import { Input } from "./ui/input"
import { Textarea } from "./ui/textarea"
import { Label } from "./ui/label"
import { Card, CardHeader, CardTitle, CardContent } from "./ui/card"
import { ChevronRight, Play, Server, Thermometer } from "lucide-react"

export function ExperimentView() {
    const { projectId } = useParams()
    const [project, setProject] = useState(null)

    const [newExp, setNewExp] = useState({
        name: "",
        model_name: "gpt-4o",
        temperature: 0.7,
        system_prompt: ""
    })

    const [inputPrompt, setInputPrompt] = useState("")
    const [activeExperimentId, setActiveExperimentId] = useState(null)
    const [running, setRunning] = useState(false)
    const [runs, setRuns] = useState([])

    const fetchProject = React.useCallback(async () => {
        if (!projectId) return
        try {
            const [projRes, expsRes] = await Promise.all([
                api.get(`/projects/${projectId}`),
                api.get(`/projects/${projectId}/experiments/`)
            ])
            const proj = projRes.data
            proj.experiments = expsRes.data || []
            setProject(proj)
        } catch (error) {
            console.error("Failed to fetch project:", error)
        }
    }, [projectId])

    useEffect(() => {
        fetchProject()
    }, [fetchProject])

    useEffect(() => {
        if (!activeExperimentId) {
            setRuns([])
            return
        }
        api.get(`/experiments/${activeExperimentId}/runs/`)
            .then(res => setRuns(res.data || []))
            .catch(() => setRuns([]))
    }, [activeExperimentId])

    async function createExperiment(e) {
        e.preventDefault()
        try {
            await api.post(`/projects/${projectId}/experiments/`, newExp)
            setNewExp({ name: "", model_name: "gpt-4o", temperature: 0.7, system_prompt: "" })
            fetchProject() // Refresh to see new experiment
        } catch (error) {
            console.error("Failed to create experiment:", error)
        }
    }

    async function runExperiment(experiment) {
        if (!inputPrompt) return
        setRunning(true)
        try {
            await api.post(`/experiments/${experiment.id}/runs/`, { user_input: inputPrompt })
            const runsRes = await api.get(`/experiments/${experiment.id}/runs/`)
            setRuns(runsRes.data || [])
        } catch (error) {
            console.error("Failed to run experiment:", error)
        } finally {
            setRunning(false)
            setInputPrompt("")
        }
    }

    if (!project) return (
        <div className="flex items-center justify-center min-h-[40vh]">
            <div className="text-muted-foreground text-sm loading-pulse">Loading…</div>
        </div>
    )

    return (
        <div className="space-y-8">
            <nav className="flex items-center gap-2 text-sm text-muted-foreground">
                <Link to="/" className="hover:text-foreground transition-colors">Projects</Link>
                <ChevronRight className="h-4 w-4 shrink-0 opacity-70" />
                <span className="text-foreground font-medium truncate">{project.name}</span>
            </nav>

            <div className="grid gap-8 lg:grid-cols-[360px_1fr]">
                <div className="space-y-6">
                    <Card className="border-border/70 shadow-[0_4px_24px_-4px_rgba(0,0,0,0.35)] rounded-xl overflow-hidden">
                        <CardHeader className="pb-3">
                            <CardTitle className="text-base font-semibold">New experiment</CardTitle>
                            <p className="text-sm text-muted-foreground font-normal mt-0.5">Configure name, model, and system prompt.</p>
                        </CardHeader>
                        <CardContent>
                            <form onSubmit={createExperiment} className="space-y-4">
                                <div className="space-y-2">
                                    <Label>Name</Label>
                                    <Input
                                        placeholder="e.g. Base Prompt v1"
                                        value={newExp.name}
                                        onChange={e => setNewExp({ ...newExp, name: e.target.value })}
                                        className="rounded-lg"
                                    />
                                </div>
                                <div className="grid grid-cols-2 gap-4">
                                    <div className="space-y-2">
                                        <Label>Model</Label>
                                        <Input
                                            value={newExp.model_name}
                                            onChange={e => setNewExp({ ...newExp, model_name: e.target.value })}
                                            className="rounded-lg"
                                        />
                                    </div>
                                    <div className="space-y-2">
                                        <Label>Temp</Label>
                                        <Input
                                            type="number" step="0.1"
                                            value={newExp.temperature}
                                            onChange={e => setNewExp({ ...newExp, temperature: parseFloat(e.target.value) })}
                                            className="rounded-lg"
                                        />
                                    </div>
                                </div>
                                <div className="space-y-2">
                                    <Label>System Prompt</Label>
                                    <Textarea
                                        className="min-h-[100px] rounded-lg"
                                        value={newExp.system_prompt}
                                        onChange={e => setNewExp({ ...newExp, system_prompt: e.target.value })}
                                    />
                                </div>
                                <Button type="submit" className="w-full rounded-lg">Add experiment</Button>
                            </form>
                        </CardContent>
                    </Card>

                    <div className="space-y-3">
                        <h3 className="text-sm font-medium text-muted-foreground px-1 tracking-tight">Experiments</h3>
                        <div className="space-y-2">
                            {project.experiments?.map(exp => (
                                <div
                                    key={exp.id}
                                    onClick={() => setActiveExperimentId(exp.id)}
                                    className={`p-3.5 rounded-xl border cursor-pointer transition-all ${activeExperimentId === exp.id
                                        ? "bg-primary/10 border-primary/60 shadow-[0_0_0_1px_hsl(var(--primary)/0.2)]"
                                        : "bg-card/50 border-border/70 hover:bg-accent/20 hover:border-border"
                                        }`}
                                >
                                    <div className="font-medium text-sm">{exp.name}</div>
                                    <div className="text-xs text-muted-foreground flex gap-3 mt-1.5">
                                        <span className="flex items-center gap-1"><Server className="w-3 h-3" /> {exp.model_name}</span>
                                        <span className="flex items-center gap-1"><Thermometer className="w-3 h-3" /> {exp.temperature}</span>
                                    </div>
                                </div>
                            ))}
                        </div>
                    </div>
                </div>

                <div className="space-y-6">
                    {activeExperimentId ? (
                        (() => {
                            const activeExp = project.experiments.find(e => e.id === activeExperimentId)
                            if (!activeExp) return null
                            return (
                                <>
                                    <Card className="border-border/70 shadow-[0_4px_24px_-4px_rgba(0,0,0,0.35)] rounded-xl overflow-hidden">
                                        <CardHeader className="pb-3">
                                            <CardTitle className="text-base font-semibold">Run: {activeExp.name}</CardTitle>
                                            <p className="text-sm text-muted-foreground font-normal mt-0.5">Send a message and see the model response using your project context.</p>
                                        </CardHeader>
                                        <CardContent className="space-y-4">
                                            <div className="p-4 bg-muted/25 rounded-xl text-sm whitespace-pre-wrap border border-border/50">
                                                <span className="text-xs font-semibold text-muted-foreground uppercase tracking-wider block mb-1.5">System prompt</span>
                                                {activeExp.system_prompt || <span className="italic text-muted-foreground">(empty)</span>}
                                            </div>
                                            <div className="flex flex-wrap gap-2">
                                                <Input
                                                    placeholder="Type a message and run…"
                                                    value={inputPrompt}
                                                    onChange={e => setInputPrompt(e.target.value)}
                                                    className="flex-1 min-w-[200px] rounded-lg"
                                                />
                                                <Button onClick={() => runExperiment(activeExp)} disabled={running} className="shrink-0 rounded-lg">
                                                    <Play className="w-4 h-4 mr-2" />
                                                    {running ? "Running…" : "Run"}
                                                </Button>
                                            </div>
                                        </CardContent>
                                    </Card>

                                    <div className="space-y-4">
                                        <h3 className="text-sm font-medium text-muted-foreground tracking-tight">History</h3>
                                        {runs.length === 0 ? (
                                            <div className="rounded-xl border-2 border-dashed border-border/50 bg-card/20 py-12 text-center text-sm text-muted-foreground px-6">
                                                No runs yet. Run a message above to see results.
                                            </div>
                                        ) : (
                                            <div className="space-y-3">
                                                {[...runs].reverse().map(log => (
                                                    <Card key={log.id} className="run-bubble border-border/70 shadow-sm rounded-xl overflow-hidden">
                                                        <CardContent className="p-4 space-y-3">
                                                            <div className="flex items-start justify-between gap-4">
                                                                <div className="space-y-1 min-w-0">
                                                                    <div className="text-xs font-semibold text-primary uppercase tracking-wider">User</div>
                                                                    <div className="text-sm break-words">{log.user_input}</div>
                                                                </div>
                                                                <div className="text-xs text-muted-foreground tabular-nums shrink-0">{log.latency_ms}ms</div>
                                                            </div>
                                                            <div className="space-y-1 pt-3 border-t border-border/60">
                                                                <div className="text-xs font-semibold text-primary uppercase tracking-wider">Response</div>
                                                                <div className="text-sm text-muted-foreground break-words">{log.ai_response}</div>
                                                            </div>
                                                        </CardContent>
                                                    </Card>
                                                ))}
                                            </div>
                                        )}
                                    </div>
                                </>
                            )
                        })()
                    ) : (
                        <div className="flex flex-col items-center justify-center min-h-[50vh] rounded-xl border-2 border-dashed border-border/50 bg-card/20 text-center px-8 py-12">
                            <p className="text-muted-foreground text-sm font-medium">Select an experiment</p>
                            <p className="text-muted-foreground/80 text-sm mt-1.5">Choose one from the list to run messages and view history.</p>
                        </div>
                    )}
                </div>
            </div>
        </div>
    )
}
