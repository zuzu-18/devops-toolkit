import React from 'react';
import { WebView } from 'react-native-webview';

// HTML and JavaScript for the CodeMirror editor
// We load CodeMirror and the YAML mode from a CDN for simplicity.
const editorHtml = `
<!DOCTYPE html>
<html>
<head>
  <meta name="viewport" content="width=device-width, initial-scale=1, user-scalable=no">
  <link rel="stylesheet" href="https://cdnjs.cloudflare.com/ajax/libs/codemirror/5.65.5/codemirror.min.css">
  <link rel="stylesheet" href="https://cdnjs.cloudflare.com/ajax/libs/codemirror/5.65.5/theme/material-darker.min.css">
  <script src="https://cdnjs.cloudflare.com/ajax/libs/codemirror/5.65.5/codemirror.min.js"></script>
  <script src="https://cdnjs.cloudflare.com/ajax/libs/codemirror/5.65.5/mode/yaml/yaml.min.js"></script>
  <style>
    html, body, .CodeMirror { 
      height: 100%; 
      margin: 0; 
      padding: 0; 
      font-family: 'Courier New', monospace; 
      font-size: 14px; 
    }
    .CodeMirror-gutters { 
      background-color: #263238 !important; 
    }
    .CodeMirror {
      background-color: #263238 !important;
      color: #eeffff !important;
    }
    .CodeMirror-cursor {
      border-left: 2px solid #eeffff !important;
    }
    .CodeMirror-selected {
      background: rgba(255, 255, 255, 0.2) !important;
    }
  </style>
</head>
<body>
  <script>
    let editor;
    
    // Initialize CodeMirror when the page loads
    function initEditor() {
      editor = CodeMirror(document.body, {
        lineNumbers: true,
        mode: 'yaml',
        theme: 'material-darker',
        lineWrapping: false, // This is the key to prevent wrapping!
        autocorrect: false,
        autocapitalize: 'off',
        indentUnit: 2,
        tabSize: 2,
        indentWithTabs: false,
        smartIndent: true,
        electricChars: true,
        autoCloseBrackets: true,
        matchBrackets: true,
        showTrailingSpace: true,
        styleActiveLine: true,
        foldGutter: true,
        gutters: ["CodeMirror-linenumbers", "CodeMirror-foldgutter"]
      });

      // Function to set content from React Native
      window.setContent = function(content) {
        if (editor) {
          editor.setValue(content || '');
          editor.refresh();
        }
      };
      
      // Listen for changes and post them back to React Native
      editor.on('change', (instance) => {
        const content = instance.getValue();
        if (window.ReactNativeWebView) {
          window.ReactNativeWebView.postMessage(JSON.stringify({
            type: 'contentChange',
            content: content
          }));
        }
      });
      
      // Notify React Native that editor is ready
      if (window.ReactNativeWebView) {
        window.ReactNativeWebView.postMessage(JSON.stringify({
          type: 'editorReady'
        }));
      }
    }
    
    // Initialize when DOM is ready
    if (document.readyState === 'loading') {
      document.addEventListener('DOMContentLoaded', initEditor);
    } else {
      initEditor();
    }
  </script>
</body>
</html>
`;

interface CodeEditorProps {
  initialContent: string;
  onContentChange: (content: string) => void;
  style?: any;
}

const CodeEditor: React.FC<CodeEditorProps> = ({ 
  initialContent, 
  onContentChange, 
  style 
}) => {
  const webViewRef = React.useRef<WebView>(null);
  const [isEditorReady, setIsEditorReady] = React.useState(false);
  const currentContentRef = React.useRef<string>(initialContent || '');

  // Update the ref when initialContent changes (for new files)
  React.useEffect(() => {
    currentContentRef.current = initialContent || '';
  }, [initialContent]);

  // When the component mounts, we inject the initial YAML content
  // We use an empty dependency array to prevent feedback loops
  React.useEffect(() => {
    if (webViewRef.current && isEditorReady) {
      // We use a timeout to ensure the webview's JS context is ready
      const timeoutId = setTimeout(() => {
        const script = `setContent(\`${(initialContent || '').replace(/`/g, '\\`')}\`); true;`;
        webViewRef.current?.injectJavaScript(script);
      }, 250); // A small delay can help ensure reliability

      return () => clearTimeout(timeoutId);
    }
  }, [isEditorReady]); // Only depend on isEditorReady, not initialContent

  const handleMessage = (event: any) => {
    try {
      const data = JSON.parse(event.nativeEvent.data);
      
      if (data.type === 'editorReady') {
        setIsEditorReady(true);
      } else if (data.type === 'contentChange') {
        // Only call onContentChange if the content is actually different
        // This prevents unnecessary re-renders
        if (data.content !== currentContentRef.current) {
          currentContentRef.current = data.content;
          onContentChange(data.content);
        }
      }
    } catch (error) {
      console.error('CodeEditor: Error parsing message:', error);
    }
  };

  return (
    <WebView
      ref={webViewRef}
      originWhitelist={['*']}
      source={{ html: editorHtml }}
      style={[{ flex: 1, backgroundColor: '#263238' }, style]}
      onMessage={handleMessage}
      // Injected JavaScript to run when the view loads
      injectedJavaScript={`
        // Disable text selection popups on mobile
        document.body.style.userSelect = 'none';
        document.body.style.webkitUserSelect = 'none';
        document.body.style.webkitTouchCallout = 'none';
        true; // must be last statement
      `}
      javaScriptEnabled={true}
      domStorageEnabled={true}
      startInLoadingState={false}
      scalesPageToFit={false}
      scrollEnabled={true}
      showsHorizontalScrollIndicator={false}
      showsVerticalScrollIndicator={false}
    />
  );
};

export default CodeEditor;
