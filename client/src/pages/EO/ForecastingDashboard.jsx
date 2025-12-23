import { useState, useEffect } from 'react';
import { fetchDemandForecast, forecastCapacity } from '../../api/eo.js';

export default function ForecastingDashboard() {
  const [view, setView] = useState('overview'); // 'overview' | 'capacity-planner' | 'benchmarks'
  const [forecasts, setForecasts] = useState([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);
  
  // For capacity planner
  const [selectedType, setSelectedType] = useState('workshop');
  const [proposedCapacity, setProposedCapacity] = useState(50);
  const [capacityForecast, setCapacityForecast] = useState(null);
  const [forecasting, setForecasting] = useState(false);

  useEffect(() => {
    loadForecasts();
  }, []);

  const loadForecasts = async () => {
    setLoading(true);
    setError(null);
    try {
      const data = await fetchDemandForecast();
      setForecasts(data.predictions || []);
    } catch (e) {
      setError(e.message || 'Failed to load forecasts');
    } finally {
      setLoading(false);
    }
  };

  const handleForecastCapacity = async () => {
    setForecasting(true);
    try {
      const result = await forecastCapacity(selectedType, parseInt(proposedCapacity));
      setCapacityForecast(result);
    } catch (e) {
      setError(e.message || 'Forecasting failed');
    } finally {
      setForecasting(false);
    }
  };

  if (loading) {
    return <div className="spinner">Loading forecasts...</div>;
  }

  return (
    <div style={{ padding: '20px' }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '24px' }}>
        <h2>Demand Forecasting</h2>
        <div style={{ display: 'flex', gap: '8px' }}>
          <button 
            className={`btn ${view === 'overview' ? 'primary' : ''}`}
            onClick={() => setView('overview')}
          >
            Overview
          </button>
          <button 
            className={`btn ${view === 'capacity-planner' ? 'primary' : ''}`}
            onClick={() => setView('capacity-planner')}
          >
            Capacity Planner
          </button>
        </div>
      </div>

      {error && <div className="error" style={{ marginBottom: '16px' }}>{error}</div>}

      {view === 'overview' && (
        <div>
          <p style={{ marginBottom: '20px', color: '#666' }}>
            Historical analysis of event demand patterns and waitlist trends. This helps predict future capacity needs.
          </p>
          
          {forecasts.length === 0 ? (
            <div className="card" style={{ padding: '40px', textAlign: 'center' }}>
              <p className="muted">No historical data available yet. Events need to be completed for forecasting.</p>
            </div>
          ) : (
            <div style={{ display: 'grid', gap: '16px' }}>
              {forecasts.map((forecast, idx) => (
                <div key={idx} className="card" style={{ borderLeft: `4px solid ${getPressureColor(forecast.avgWaitlistPressure)}` }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'start', marginBottom: '12px' }}>
                    <div>
                      <h3 style={{ margin: 0, textTransform: 'capitalize' }}>
                        {forecast.eventType} Events
                      </h3>
                      <div className="muted" style={{ fontSize: '12px', marginTop: '4px' }}>
                        Based on {forecast.eventCount} past events
                      </div>
                    </div>
                    <span style={{ 
                      display: 'inline-block',
                      padding: '4px 12px',
                      borderRadius: '4px',
                      backgroundColor: getPressureColor(forecast.avgWaitlistPressure),
                      color: 'white',
                      fontSize: '12px',
                      fontWeight: 'bold'
                    }}>
                      {forecast.avgWaitlistPressure.toUpperCase()} DEMAND
                    </span>
                  </div>

                  <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '16px', marginBottom: '12px' }}>
                    <div>
                      <div style={{ fontSize: '12px', color: '#666', marginBottom: '4px' }}>Avg. Capacity Utilization</div>
                      <div style={{ fontSize: '24px', fontWeight: 'bold' }}>
                        {(forecast.avgCapacityUtilization * 100).toFixed(1)}%
                      </div>
                    </div>
                    <div>
                      <div style={{ fontSize: '12px', color: '#666', marginBottom: '4px' }}>Avg. Waitlist Ratio</div>
                      <div style={{ fontSize: '24px', fontWeight: 'bold' }}>
                        {(forecast.avgWaitlistRatio * 100).toFixed(1)}%
                      </div>
                    </div>
                  </div>

                  {forecast.peakMonths && forecast.peakMonths.length > 0 && (
                    <div style={{ backgroundColor: '#f5f5f5', padding: '8px', borderRadius: '4px' }}>
                      <div style={{ fontSize: '12px', color: '#666', marginBottom: '4px' }}>Peak Months</div>
                      <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap' }}>
                        {forecast.peakMonths.map((pm, i) => (
                          <span key={i} style={{ fontSize: '12px', padding: '4px 8px', backgroundColor: 'white', borderRadius: '3px' }}>
                            {pm.month}: {pm.eventCount} events
                          </span>
                        ))}
                      </div>
                    </div>
                  )}

                  {forecast.recommendation && (
                    <div style={{ marginTop: '12px', padding: '8px', backgroundColor: '#fff3cd', borderRadius: '4px', fontSize: '13px', color: '#666' }}>
                      💡 {forecast.recommendation}
                    </div>
                  )}
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {view === 'capacity-planner' && (
        <div>
          <p style={{ marginBottom: '20px', color: '#666' }}>
            Plan optimal capacity for new events based on historical demand patterns
          </p>
          
          <div className="card" style={{ maxWidth: '500px' }}>
            <div style={{ marginBottom: '16px' }}>
              <label>Event Type</label>
              <select 
                value={selectedType} 
                onChange={(e) => setSelectedType(e.target.value)}
                style={{ width: '100%', padding: '8px', borderRadius: '4px', border: '1px solid #ddd' }}
              >
                <option value="workshop">Workshop</option>
                <option value="trip">Trip</option>
                <option value="bazaar">Bazaar</option>
                <option value="conference">Conference</option>
                <option value="platform">Platform</option>
              </select>
            </div>

            <div style={{ marginBottom: '16px' }}>
              <label>
                Proposed Capacity: <strong>{proposedCapacity}</strong>
              </label>
              <input 
                type="range" 
                min="10" 
                max="500" 
                value={proposedCapacity}
                onChange={(e) => setProposedCapacity(e.target.value)}
                style={{ width: '100%' }}
              />
            </div>

            <button 
              className="btn btn-primary" 
              onClick={handleForecastCapacity}
              disabled={forecasting}
              style={{ width: '100%' }}
            >
              {forecasting ? 'Analyzing...' : 'Get Forecast'}
            </button>
          </div>

          {capacityForecast && (
            <div className="card" style={{ marginTop: '20px', backgroundColor: '#f9f9f9' }}>
              <h3 style={{ marginTop: 0 }}>Forecast Results</h3>
              
              <div style={{ backgroundColor: 'white', padding: '16px', borderRadius: '4px', marginBottom: '12px' }}>
                <div style={{ marginBottom: '12px' }}>
                  <div style={{ fontSize: '12px', color: '#666' }}>Event Type</div>
                  <div style={{ fontSize: '16px', fontWeight: 'bold', textTransform: 'capitalize' }}>
                    {capacityForecast.eventType}
                  </div>
                </div>
                
                <div style={{ marginBottom: '12px' }}>
                  <div style={{ fontSize: '12px', color: '#666' }}>Confidence Level</div>
                  <div style={{ 
                    fontSize: '16px', 
                    fontWeight: 'bold',
                    color: capacityForecast.confidence === 'high' ? '#28a745' : capacityForecast.confidence === 'medium' ? '#ffc107' : '#6c757d'
                  }}>
                    {capacityForecast.confidence.toUpperCase()}
                  </div>
                </div>

                {capacityForecast.forecast && (
                  <div>
                    <div style={{ marginBottom: '12px' }}>
                      <div style={{ fontSize: '12px', color: '#666' }}>Expected Registrations</div>
                      <div style={{ fontSize: '24px', fontWeight: 'bold' }}>
                        {capacityForecast.forecast.expectedRegistrations}
                      </div>
                    </div>
                    
                    <div style={{ marginBottom: '12px' }}>
                      <div style={{ fontSize: '12px', color: '#666' }}>Expected Waitlist</div>
                      <div style={{ fontSize: '24px', fontWeight: 'bold', color: '#dc3545' }}>
                        {capacityForecast.forecast.expectedWaitlist}
                      </div>
                    </div>

                    <div style={{ marginBottom: '12px' }}>
                      <div style={{ fontSize: '12px', color: '#666' }}>Utilization Rate</div>
                      <div style={{ fontSize: '18px', fontWeight: 'bold' }}>
                        {(capacityForecast.forecast.utilizationRate * 100).toFixed(1)}%
                      </div>
                    </div>
                  </div>
                )}
              </div>

              {capacityForecast.recommendation && (
                <div style={{ padding: '12px', backgroundColor: '#e7f3ff', borderRadius: '4px', borderLeft: '4px solid #2196F3' }}>
                  <div style={{ fontSize: '12px', fontWeight: 'bold', marginBottom: '4px' }}>RECOMMENDATION</div>
                  <div style={{ fontSize: '13px', color: '#1565c0' }}>
                    {capacityForecast.recommendation}
                  </div>
                </div>
              )}
            </div>
          )}
        </div>
      )}
    </div>
  );
}

function getPressureColor(pressure) {
  switch (pressure) {
    case 'high': return '#dc3545';
    case 'medium': return '#ffc107';
    case 'low': return '#28a745';
    default: return '#6c757d';
  }
}
