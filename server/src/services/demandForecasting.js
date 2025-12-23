import Registration from '../models/Registration.js';
import Event from '../models/Event.js';

/**
 * Demand Forecasting Service
 * Predicts future event capacity needs based on historical waitlist patterns
 */

/**
 * Get historical metrics for a specific event type
 * Analyzes past events to understand demand patterns
 */
export async function getHistoricalMetrics(eventType, monthsBack = 6) {
  const cutoffDate = new Date();
  cutoffDate.setMonth(cutoffDate.getMonth() - monthsBack);

  // Get past events of this type
  const pastEvents = await Event.find({
    type: eventType,
    endAt: { $lt: new Date() },
    startAt: { $gte: cutoffDate }
  }).select('_id capacity startAt');

  if (pastEvents.length === 0) {
    return {
      eventType,
      eventCount: 0,
      avgWaitlistRatio: 0,
      avgCapacityUtilization: 0,
      peakMonths: [],
      recommendation: 'Insufficient historical data'
    };
  }

  const eventIds = pastEvents.map(e => e._id);

  // Get registration data for these events
  const registrations = await Registration.aggregate([
    { $match: { event: { $in: eventIds } } },
    {
      $group: {
        _id: '$event',
        registered: {
          $sum: { $cond: [{ $eq: ['$status', 'registered'] }, 1, 0] }
        },
        waitlisted: {
          $sum: { $cond: [{ $eq: ['$status', 'waitlisted'] }, 1, 0] }
        },
        attended: { $sum: { $cond: ['$attended', 1, 0] } }
      }
    }
  ]);

  // Calculate metrics
  let totalWaitlistCount = 0;
  let totalCapacityUsed = 0;
  let totalCapacity = 0;
  let eventsWithCapacity = 0;

  registrations.forEach(reg => {
    const event = pastEvents.find(e => e._id.toString() === reg._id.toString());
    if (event && event.capacity) {
      totalWaitlistCount += reg.waitlisted;
      totalCapacityUsed += Math.min(reg.registered, event.capacity);
      totalCapacity += event.capacity;
      eventsWithCapacity++;
    }
  });

  const avgWaitlistRatio = eventsWithCapacity > 0 && totalCapacity > 0
    ? totalWaitlistCount / totalCapacity
    : 0;

  const avgCapacityUtilization = totalCapacity > 0
    ? (totalCapacityUsed / totalCapacity)
    : 0;

  // Get peak months
  const monthlyData = {};
  pastEvents.forEach(evt => {
    const month = new Date(evt.startAt).toISOString().slice(0, 7);
    monthlyData[month] = (monthlyData[month] || 0) + 1;
  });

  const peakMonths = Object.entries(monthlyData)
    .sort((a, b) => b[1] - a[1])
    .slice(0, 3)
    .map(([month, count]) => ({ month, eventCount: count }));

  return {
    eventType,
    eventCount: pastEvents.length,
    avgWaitlistRatio: Number(avgWaitlistRatio.toFixed(3)),
    avgCapacityUtilization: Number(avgCapacityUtilization.toFixed(3)),
    peakMonths,
    metricsWindow: `${monthsBack} months`
  };
}

/**
 * Forecast capacity for a similar upcoming event
 * Based on historical patterns of the same event type
 */
export async function forecastEventCapacity(eventType, proposedCapacity, monthsBack = 6) {
  const historicalMetrics = await getHistoricalMetrics(eventType, monthsBack);

  if (historicalMetrics.eventCount === 0) {
    return {
      eventType,
      proposedCapacity,
      forecast: null,
      confidence: 'low',
      message: 'Insufficient historical data for this event type',
      recommendation: 'Recommend capacity based on similar events or demand surveys'
    };
  }

  // Forecast expected registrations and waitlist
  const expectedRegistrations = Math.ceil(proposedCapacity / Math.max(historicalMetrics.avgCapacityUtilization, 0.5));
  const expectedWaitlist = Math.ceil(expectedRegistrations * Math.max(historicalMetrics.avgWaitlistRatio, 0.1));

  // Confidence based on number of historical events
  let confidence = 'low';
  if (historicalMetrics.eventCount >= 10) confidence = 'high';
  else if (historicalMetrics.eventCount >= 5) confidence = 'medium';

  // Generate recommendation
  let recommendation = `Expected ~${expectedRegistrations} registrations with ~${expectedWaitlist} on waitlist. `;
  
  if (expectedWaitlist > 0) {
    const recommendedCapacity = Math.ceil(proposedCapacity * (1 + (expectedWaitlist / expectedRegistrations) * 0.3));
    recommendation += `Consider increasing capacity to ~${recommendedCapacity} to reduce waitlist pressure.`;
  } else {
    recommendation += 'Current capacity should handle demand comfortably.';
  }

  return {
    eventType,
    proposedCapacity,
    forecast: {
      expectedRegistrations,
      expectedWaitlist,
      utilizationRate: Number((expectedRegistrations / (expectedRegistrations + expectedWaitlist)).toFixed(2))
    },
    confidence,
    basedOnEvents: historicalMetrics.eventCount,
    avgUtilization: historicalMetrics.avgCapacityUtilization,
    avgWaitlistRatio: historicalMetrics.avgWaitlistRatio,
    peakMonths: historicalMetrics.peakMonths,
    recommendation
  };
}

/**
 * Compare current event's performance to historical benchmarks
 */
export async function compareEventToBenchmark(eventId) {
  const event = await Event.findById(eventId).select('type capacity startAt endAt');
  if (!event) {
    return { error: 'Event not found' };
  }

  // Get this event's registrations
  const eventRegs = await Registration.aggregate([
    { $match: { event: event._id } },
    {
      $group: {
        _id: null,
        registered: {
          $sum: { $cond: [{ $eq: ['$status', 'registered'] }, 1, 0] }
        },
        waitlisted: {
          $sum: { $cond: [{ $eq: ['$status', 'waitlisted'] }, 1, 0] }
        },
        attended: { $sum: { $cond: ['$attended', 1, 0] } }
      }
    }
  ]);

  const eventMetrics = eventRegs[0] || { registered: 0, waitlisted: 0, attended: 0 };

  // Get benchmarks for this event type
  const benchmarks = await getHistoricalMetrics(event.type);

  const utilizationRate = event.capacity > 0 ? eventMetrics.registered / event.capacity : 0;
  const waitlistRatio = eventMetrics.registered > 0 ? eventMetrics.waitlisted / eventMetrics.registered : 0;

  return {
    eventId: event._id,
    eventType: event.type,
    eventMetrics: {
      registered: eventMetrics.registered,
      waitlisted: eventMetrics.waitlisted,
      attended: eventMetrics.attended,
      capacity: event.capacity,
      utilizationRate: Number(utilizationRate.toFixed(3))
    },
    benchmarks: {
      avgUtilization: benchmarks.avgCapacityUtilization,
      avgWaitlistRatio: benchmarks.avgWaitlistRatio,
      totalHistoricalEvents: benchmarks.eventCount
    },
    comparison: {
      utilizationVsBenchmark: Number((utilizationRate - benchmarks.avgCapacityUtilization).toFixed(3)),
      waitlistVsBenchmark: Number((waitlistRatio - benchmarks.avgWaitlistRatio).toFixed(3))
    },
    insight: generateInsight(utilizationRate, benchmarks.avgCapacityUtilization, waitlistRatio, benchmarks.avgWaitlistRatio)
  };
}

/**
 * Generate human-readable insight about event performance
 */
function generateInsight(utilization, avgUtilization, waitlistRatio, avgWaitlistRatio) {
  const utilizationDiff = utilization - avgUtilization;
  const waitlistDiff = waitlistRatio - avgWaitlistRatio;

  let insight = '';

  if (utilizationDiff > 0.2) {
    insight += 'This event is significantly more popular than average. ';
  } else if (utilizationDiff > 0.05) {
    insight += 'This event is slightly more popular than average. ';
  } else if (utilizationDiff < -0.2) {
    insight += 'This event attracted fewer attendees than average. ';
  } else {
    insight += 'This event performed inline with historical trends. ';
  }

  if (waitlistDiff > 0.1) {
    insight += 'Waitlist demand exceeded typical patterns—consider increasing capacity for future similar events.';
  } else if (waitlistDiff < -0.1) {
    insight += 'Waitlist demand was lower than usual—current capacity may have been adequate.';
  }

  return insight;
}

/**
 * Forecast demand for all event types
 * Returns predictions for different seasons/patterns
 */
export async function forecastAllEventTypes() {
  const eventTypes = ['workshop', 'trip', 'bazaar', 'conference', 'platform'];
  const forecasts = [];

  for (const type of eventTypes) {
    const metrics = await getHistoricalMetrics(type);
    if (metrics.eventCount > 0) {
      forecasts.push({
        ...metrics,
        avgWaitlistPressure: metrics.avgWaitlistRatio > 0.2 ? 'high' : metrics.avgWaitlistRatio > 0.1 ? 'medium' : 'low'
      });
    }
  }

  // Sort by waitlist pressure (most pressing first)
  forecasts.sort((a, b) => {
    const pressureOrder = { high: 0, medium: 1, low: 2 };
    return pressureOrder[a.avgWaitlistPressure] - pressureOrder[b.avgWaitlistPressure];
  });

  return {
    generatedAt: new Date(),
    forecastCount: forecasts.length,
    predictions: forecasts,
    topConcern: forecasts.length > 0 ? forecasts[0] : null
  };
}
