const axios = require('axios');
const captainModel = require('../models/captain.model');

module.exports.getAddressCoordinate = async (address) => {
    if (!address) {
        throw new Error('Address is required');
    }

    const apiKey = process.env.OPENCAGE_API_KEY;
    const url = `https://api.opencagedata.com/geocode/v1/json`;

    try {
        const response = await axios.get(url, {
            params: { q: address, key: apiKey }
        });

        const results = response.data.results;
        if (results.length === 0) {
            throw new Error('No coordinates found for the given address');
        }

        const location = results[0].geometry;
        return {
            ltd: location.lat,
            lng: location.lng
        };
    } catch (error) {
        console.error(error);
        throw new Error(`Failed to fetch coordinates: ${error.message}`);
    }
}

module.exports.getDistanceTime = async (origin, destination) => {
    if (!origin || !destination) {
        throw new Error('Origin and destination are required');
    }

    try {
        // Get coordinates for origin and destination using OpenCage
        const getCoordinates = async (address) => {
            const apiKey = process.env.OPENCAGE_API_KEY;
            const url = `https://api.opencagedata.com/geocode/v1/json`;
            const response = await axios.get(url, {
                params: { q: address, key: apiKey }
            });
            
            if (response.data.results.length === 0) {
                throw new Error(`No coordinates found for: ${address}`);
            }
            
            const { lat, lng } = response.data.results[0].geometry;
            return { latitude: lat, longitude: lng };
        };

        const originCoords = await getCoordinates(origin);
        const destCoords = await getCoordinates(destination);

        // Use OSRM to get distance and duration
        const osrmUrl = `https://router.project-osrm.org/route/v1/driving/${originCoords.longitude},${originCoords.latitude};${destCoords.longitude},${destCoords.latitude}?overview=false`;
        
        const osrmResponse = await axios.get(osrmUrl);

        if (osrmResponse.data.code !== 'Ok') {
            throw new Error('Unable to fetch distance and time');
        }

        const route = osrmResponse.data.routes[0];
        
        return {
            distance: {
                text: `${(route.distance / 1000).toFixed(2)} km`,
                value: route.distance // in meters
            },
            duration: {
                text: `${Math.round(route.duration / 60)} mins`,
                value: route.duration // in seconds
            }
        };

    } catch (error) {
        console.error(error);
        throw error;
    }
}

module.exports.getAutoCompleteSuggestions = async (input) => {
    if (!input) {
        throw new Error('query is required');
    }

    const apiKey = process.env.OPENCAGE_API_KEY;
    const url = `https://api.opencagedata.com/geocode/v1/json`;

    try {
        const response = await axios.get(url, {
            params: { 
                q: input, 
                key: apiKey, 
                limit: 5 
            }
        });
        
        if (response.data.results && response.data.results.length > 0) {
            return response.data.results
                .map(result => result.formatted)
                .filter(value => value);
        } else {
            throw new Error('Unable to fetch suggestions');
        }
    } catch (error) {
        console.error(error);
        throw error;
    }
}

module.exports.getCaptainsInTheRadius = async (ltd, lng, radius) => {
    // radius in km

    const captains = await captainModel.find({
        location: {
            $geoWithin: {
                $centerSphere: [ [ ltd, lng ], radius / 6371 ]
            }
        }
    });

    return captains;
}