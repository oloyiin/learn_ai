# Usage of Generative AI Tools During Development

## Strategies for any use of generative AI tools

Our strategy was to use AI as a force multiplier rather than a replacement for engineering. We maintained a "Human-in-the-Loop" philosophy, ensuring that every line of code generated was reviewed, understood, and often refactored.

### 1. The "Junior Developer" Simulation
We treated AI tools (specifically Cursor and ChatGPT) not as an oracle, but as a junior developer.
*   **Delegation:** We delegated repetitive tasks like "create a TypeScript interface for this Supabase table" or "write unit tests for this utility function."
*   **Review:** We assumed the output was likely to contain subtle bugs or security flaws (especially with RLS policies) and reviewed it line-by-line.
*   **Correction:** When the AI failed, we didn't just regenerate; we explained the error back to it to "teach" it the context.

### 2. Diagnosis-First Debugging
Instead of pasting error messages and asking for a fix, we adopted a diagnosis-first approach.
*   **Step 1:** Ask the AI to *explain* the error and identify the root cause.
*   **Step 2:** Read the explanation to build our own mental model.
*   **Step 3:** Implement the fix ourselves, or ask the AI for a fix only after we understood the solution.

### 3. Specific Workflows by Phase
*   **Problem Definition:** We used **Gemini 3 Pro** to explore the problem space and generate a large outline of possible solutions. We fed this into **ChatGPT** to decide on the final tech stack (Spring Boot + React + Supabase).
*   **Development:** We used **Cursor (GPT-4o)** to implement features. We often had to be explicit ("THIS IS VERY IMPORTANT") to ensure the model thought through complex logic rather than just retrieving quick answers. **Claude 3.5 Sonnet** was used as a fallback when GPT-4o struggled with specific logic. **Composer** (Cursor's AI Model) was used to help go through large codebase changes as it is very fast and has a large context window.
*   **Debugging & Learning:** **Gemini Code** was particularly useful for understanding *why* a change was made, using its inline diff feature to learn from the AI's suggestions.

## Used tools, models

Across the project, generative AI was used as a learning assistant, a debugging partner, and a support tool for design and documentation.

| Tool | Model | Role & Primary Use Case |
| :--- | :--- | :--- |
| **ChatGPT** | GPT-4o / GPT-5 Preview | **Architectural Planning:** Used for high-level decisions, designing microservice boundaries, generating boilerplate (controllers, services, DTOs), and clarifying software engineering concepts. |
| **Cursor** | GPT-4o / Claude 3.5 Sonnet | **"Pair Programmer":** The primary engine for writing code. GPT-4o was better for general logic, while Claude 3.5 Sonnet excelled at complex logic and natural-sounding documentation. |
| **OpenAI Codex** | Legacy | **Boilerplate Generator:** Used for producing initial Java/Spring Boot skeletons, suggesting entity/DTO structures, and creating early CI/CD templates. |
| **Gemini** | 1.5 Pro / 2.5 Flash | **Context Analysis:** Used for summarizing large PDF documentation (assignment briefs), explaining large chunks of legacy code, and generating initial problem statements. |
| **Gemini Code** | - | **Inline Learning:** Used as a VS Code extension to generate inline diffs and explain specific code blocks without leaving the editor. |
| **Composer** | Cursor's AI | **Large Refactors:** Used to help go through large codebase changes as it is very fast and has a large context window. |

## Main prompts used

We refined our prompting strategy over time to be more structured. Below are examples of key prompts we used.

### 1. The "Error Diagnosis" Prompt
*Purpose: To prioritize learning and understanding over quick fixes.*

```yaml
task: "Diagnose an error"
context:
  error_message: "[INSERT ERROR MESSAGE]"
  code_context: "The specific file where the error occurs"
instructions:
  diagnosis_goal: "Identify the root cause first."
  solution_goal: "Provide a conceptual explanation, then the code fix."
prompt: >
  I am encountering the following error:
  [INSERT ERROR MESSAGE]
  
  Please analyze this error message in the context of the provided code.
  1. Explain what the issue is and why it is happening.
  2. Explain the theoretical solution.
  3. Provide the corrected code.
```

### 2. The "Solution Architect" Prompt
*Purpose: To get high-level recommendations for a problem before implementation, showing the "ask -> suggest -> implement" workflow.*

```yaml
task: "Propose a solution"
context:
  problem_description: "[INSERT PROBLEM DESCRIPTION]"
  constraints:
    - "Must use existing Supabase schema"
    - "Must be performant on the frontend"
instructions:
  output_format: "List 3 distinct approaches with pros/cons for each."
prompt: >
  I need to implement [FEATURE/PROBLEM].
  Given our current tech stack (React + Supabase), please propose 3 different
  architectural approaches to solve this.
  For each approach, list:
  1. The implementation steps.
  2. The potential drawbacks (performance, security, complexity).
  3. Your recommendation.
```

### 3. The "Strict JSON Enforcer" Prompt
*Purpose: To force the model to output machine-readable data for our application logic, bypassing its tendency to be 'conversational'.*

```yaml
task: "generate flashcards"
context:
  content: "[user uploaded text]"
  format_requirement: "strict json array"
instructions:
  - "do not include markdown formatting (e.g., ```json)"
  - "do not include conversational filler (e.g., 'here are your cards')"
  - "return only the raw array"
prompt: >
  you are a strict json generator API.
  analyze the provided text and generate 5 flashcards.
  
  output structure:
  [
    { "front": "question", "back": "answer" }
  ]
  
  important: return ONLY the json array. no other text.
```

## Reflections on the use of generative AI tools

### How We Identified Our Approach
Our approach evolved through trial and error. Initially, we tried asking the AI to "build a study dashboard," which resulted in a monolithic, unmaintainable mess. We realized we needed to be the architects. We shifted to designing the component hierarchy on a whiteboard (or mentally) first, and then asking the AI to implement specific, isolated components. This **"Architect-Builder" model** became our standard workflow.

### What Worked Well
*   **Rapid Prototyping:** We went from empty files to a working login and dashboard in days, which would have taken weeks manually.
*   **Learning Accelerator:** The AI acted as a 24/7 tutor. When we didn't understand why a React component was re-rendering, the AI could explain the dependency array of `useEffect` instantly.
*   **Testing:** Generating unit tests for our logic hooks (`useFlashcards`, `useNotes`) was highly effective. The AI covered edge cases we hadn't thought of.

### What Did Not Work Well (Challenges)
*   **Context Limits:** When asking the AI to refactor large files (like `NotesDashboard.tsx`), it would sometimes hallucinate imports or forget about existing functions if the file exceeded the context window. We mitigated this by breaking tasks into smaller, function-specific prompts.
*   **Complex Logic & Security:** For security-critical logic, such as Supabase RLS policies for shared folders, the AI often suggested "permissive" policies that were insecure. We had to manually review and tighten these policies to ensure users could only access their own data.
*   **UI Consistency:** AI-generated UI components often used inconsistent styling (e.g., mixing Tailwind classes with raw CSS). We established a `styles.css` variable system and explicitly instructed the AI to use our defined CSS variables (e.g., `--primary`, `--radius`) to maintain visual consistency.

### Open Questions
*   **Sustainability:** If we heavily rely on AI to write complex logic, are we building technical debt that we won't be able to debug in 6 months?
*   **Originality:** Where is the line between "using a tool" and "plagiarism"? We feel we stayed on the right side by treating AI as a pair programmer, but the line is blurry.

### Conclusion
Generative AI has been an integral part of our development process, acting as a force multiplier for our team. By documenting our usage and verifying the outputs, we ensured that we maintained academic integrity while leveraging these powerful tools to learn and build faster. We have aimed to be transparent about our reliance on these tools and have used them to enhance our understanding rather than replace it. We believe the use of these tools aided us in learning faster by explaining errors and enabled us to develop faster when possible as we proofread code these AI models produced.
