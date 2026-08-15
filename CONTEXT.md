# Ollama Next.js Chat Client

A Next.js web application providing a chat interface to a local Ollama server running Qwen2.5-Coder.

## Language

**Chat Interface**:
The main web page displaying the conversation history log and user input text area.
_Avoid_: Dashboard, console

**Premium Dark Mode**:
A dark-themed user interface styling using deep slates and charcoals to focus the user's attention on code and text readability.
_Avoid_: Light mode, vibrant gradients

**Tailwind CSS**:
The utility-first CSS framework (v4) used to build and style all components and layouts in the application.
_Avoid_: Vanilla CSS, Tailwind v3

**Bun**:
The runtime and package manager used to install dependencies and run the Next.js development server.
_Avoid_: npm, yarn, pnpm


**Next.js 16**:
The React framework used for building the application, utilizing the App Router and server API routes.
_Avoid_: Next.js Pages Router, older Next.js versions

**Conversation History**:
The list of messages exchanged between the user and assistant. This is persisted in the browser's `localStorage` to survive page reloads and can be cleared by the user.
_Avoid_: Session log, database history

**Langfuse Integration**:
The observability setup that logs LLM traces and generations (inputs, outputs, latency) to the local Langfuse server running at `http://localhost:3000`.
_Avoid_: Telemetry logger, analytics tracker

**Markdown Rendering**:
The parsing and displaying of rich text (code blocks, bold, lists) inside assistant messages using `react-markdown` to ensure readable code responses from Qwen.
_Avoid_: Plain text display, innerHTML rendering




