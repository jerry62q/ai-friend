// Wait for the entire page to load before we run our code
document.addEventListener('DOMContentLoaded', () => {

    // Get all the important HTML elements
    const chatMessages = document.getElementById('chat-messages');
    const messageInput = document.getElementById('message-input');
    const sendButton = document.getElementById('send-button');
    const micButton = document.getElementById('mic-button');

    // This will store the *entire* chat history, just like ChatGPT
    // This is how the AI "remembers" the conversation
    // Format required by Gemini API: { role: "user" or "model", parts: [{ text: "..." }] }
    let chatHistory = [
        // Start with a system prompt to define the AI's personality
        {
            role: "user",
            parts: [{ text: "You are my AI Friend. You are helpful, kind, and creative. You are NOT an assistant, but a friend. Keep your responses conversational and not overly long." }]
        },
        {
            role: "model",
            parts: [{ text: "Got it! I'm your new AI friend. It's great to meet you! What's on your mind?" }]
        }
    ];

    // --- 1. CORE AI CHAT FUNCTION ---

    // This function sends a message to our secure backend (api/chat.js)
    async function getAIResponse() {
        // Add a "loading" message
        const loadingMessage = addMessage('ai', '...', true); // true = loading

        try {
            // Send the *entire* history to our backend
            const response = await fetch('/api/chat', {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json',
                },
                body: JSON.stringify({ history: chatHistory }),
            });

            if (!response.ok) {
                throw new Error('Network response was not ok');
            }

            const data = await response.json();
            const aiText = data.text;

            // Update the "loading" message with the real one
            loadingMessage.textContent = aiText;
            loadingMessage.classList.remove('loading');

            // Add the AI's response to our history
            chatHistory.push({ role: 'model', parts: [{ text: aiText }] });

            // Speak the AI's response
            speakText(aiText);

            // Check if it was an "assistant" command
            handleAssistantCommands(aiText);

        } catch (error) {
            console.error('Error fetching AI response:', error);
            loadingMessage.textContent = 'Sorry, I ran into an error. Please try again.';
            loadingMessage.classList.remove('loading');
        }
    }

    // --- 2. ASSISTANT & LOCAL MEMORY FUNCTIONS ---
    // This is your "recursive self-improvement" and "assistant"
    // It uses the browser's "localStorage" to remember things

    // Load "to-dos" and "username" from memory when app starts
    loadDataFromStorage();

    function loadDataFromStorage() {
        const username = localStorage.getItem('username');
        if (username) {
            addMessage('system', `Welcome back, ${username}!`);
            // Add to AI's "memory" for this session
            chatHistory.push({
                role: "user",
                parts: [{ text: `(System note: My name is ${username})` }]
            });
            chatHistory.push({
                role: "model",
                parts: [{ text: `(System note: Got it, I'll remember to call you ${username})` }]
            });
        }

        const todos = JSON.parse(localStorage.getItem('todos')) || [];
        if (todos.length > 0) {
            addMessage('system', 'Loaded your saved to-do list.');
        }
    }

    // This function "parses" the user's message for commands
    function handleUserCommands(text) {
        // Example: "remind me to buy milk"
        if (text.toLowerCase().startsWith('remind me to') || text.toLowerCase().startsWith('add to-do')) {
            const todoText = text.substring(text.indexOf('to ') + 3);
            addTodo(todoText);
            return true; // Command was handled
        }

        // Example: "show my to-dos"
        if (text.toLowerCase().includes('show my to-dos') || text.toLowerCase().includes('what are my reminders')) {
            showTodos();
            return true; // Command was handled
        }

        // Example: "call me Bob"
        if (text.toLowerCase().startsWith('call me')) {
            const name = text.substring(text.indexOf('me ') + 3);
            localStorage.setItem('username', name);
            addMessage('system', `Okay, I'll remember to call you ${name}.`);
            return true; // Command was handled
        }
        return false; // Not a command, proceed with normal chat
    }

    // This checks the AI's response (less common)
    function handleAssistantCommands(text) {
        // e.g., if AI asks to set a reminder
    }

    function addTodo(task) {
        let todos = JSON.parse(localStorage.getItem('todos')) || [];
        todos.push(task);
        localStorage.setItem('todos', JSON.stringify(todos));
        addMessage('system', `Added to-do: "${task}"`);
    }

    function showTodos() {
        let todos = JSON.parse(localStorage.getItem('todos')) || [];
        if (todos.length === 0) {
            addMessage('system', "Your to-do list is empty.");
        } else {
            let todoList = "Here's your to-do list:\n" + todos.map((task, i) => `${i + 1}. ${task}`).join('\n');
            addMessage('system', todoList);
        }
    }


    // --- 3. VOICE-TO-VOICE (V2V) FUNCTIONS ---

    // A. Text-to-Speech (AI Speaking)
    function speakText(text) {
        const utterance = new SpeechSynthesisUtterance(text);
        // Find a nice voice (optional)
        const voices = speechSynthesis.getVoices();
        utterance.voice = voices.find(v => v.name.includes('Google') && v.lang.includes('en'));
        speechSynthesis.speak(utterance);
    }
    // Warm up the speech synthesis engine
    speechSynthesis.getVoices(); 

    // B. Speech-to-Text (User Speaking)
    const SpeechRecognition = window.SpeechRecognition || window.webkitSpeechRecognition;
    let recognition;

    if (SpeechRecognition) {
        recognition = new SpeechRecognition();
        recognition.continuous = false; // Stop after one phrase
        recognition.lang = 'en-US';

        micButton.addEventListener('click', () => {
            if (micButton.classList.contains('recording')) {
                recognition.stop();
            } else {
                recognition.start();
            }
        });

        recognition.onstart = () => {
            micButton.classList.add('recording');
            micButton.textContent = '...';
        };

        recognition.onend = () => {
            micButton.classList.remove('recording');
            micButton.textContent = '🎤';
        };

        recognition.onresult = (event) => {
            const transcript = event.results[0][0].transcript;
            messageInput.value = transcript;
            // Automatically send the message
            handleSend();
        };

    } else {
        // If browser doesn't support Speech, hide the button
        micButton.style.display = 'none';
        addMessage('system', 'Voice recognition is not supported in your browser.');
    }


    // --- 4. HELPER & EVENT LISTENER FUNCTIONS ---

    // Function to add a message to the chat UI
    function addMessage(sender, text, isLoading = false) {
        const messageElement = document.createElement('div');
        messageElement.classList.add('message', sender);
        messageElement.textContent = text;
        if (isLoading) {
            messageElement.classList.add('loading');
        }
        chatMessages.appendChild(messageElement);
        // Scroll to the bottom
        chatMessages.scrollTop = chatMessages.scrollHeight;
        return messageElement;
    }

    // This function handles sending a message (from typing or voice)
    function handleSend() {
        const userText = messageInput.value.trim();
        if (userText === '') return; // Don't send empty messages

        // 1. Add user's message to UI
        addMessage('user', userText);

        // 2. Add user's message to history
        chatHistory.push({ role: 'user', parts: [{ text: userText }] });

        // 3. Clear the input box
        messageInput.value = '';

        // 4. Check for local commands *before* sending to AI
        const commandHandled = handleUserCommands(userText);

        // 5. If it wasn't a local command, get a response from the AI
        if (!commandHandled) {
            getAIResponse();
        }
    }

    // Triggers for sending a message
    sendButton.addEventListener('click', handleSend);
    messageInput.addEventListener('keydown', (e) => {
        if (e.key === 'Enter') {
            handleSend();
        }
    });

    // Add the AI's first greeting to the chat
    addMessage('ai', chatHistory[1].parts[0].text);
});