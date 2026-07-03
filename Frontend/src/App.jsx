import { useEffect, useState } from 'react';
import { fetchVehicles } from './services/api';

function App() {
  const [vehicles, setVehicles] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    fetchVehicles()
      .then(setVehicles)
      .finally(() => setLoading(false));
  }, []);

  return (
    <div style={{ fontFamily: 'sans-serif', padding: '2rem' }}>
      <h1>Rental Platform</h1>
      <p>Frontend connected to PHP backend.</p>
      {loading ? <p>Loading...</p> : (
        <ul>
          {vehicles.map((vehicle) => (
            <li key={vehicle.id}>{vehicle.name}</li>
          ))}
        </ul>
      )}
    </div>
  );
}

export default App;
