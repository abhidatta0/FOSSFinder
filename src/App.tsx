const App = () => {
  const sayHello = async () => {
    try {
      const response = await fetch("/api/hello");
      if (!response.ok) {
        throw new Error(`Request failed with status ${response.status}`);
      }
      const json = await response.json();
      console.log({ json });
    } catch (error) {
      console.error(error);
    }
  };
  return (
    <div className="text-3xl font-bold underline">
      Hello App
      <button onClick={sayHello}>Say Hello</button>
    </div>
  );
};

export default App;
