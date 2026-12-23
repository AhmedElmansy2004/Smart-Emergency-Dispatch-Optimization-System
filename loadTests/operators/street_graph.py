# the street map the operators drive on (the file made by build_graph.py)
import math
import random
from pathlib import Path

import networkx as nx
import osmnx as ox

# where the map file is
GRAPH_FILE = Path(__file__).resolve().parent / "data" / "streets.graphml"


# distance in meters between two gps points
def distance_m(lat1, lng1, lat2, lng2):
    r = 6_371_000  # earth radius in meters
    p1, p2 = math.radians(lat1), math.radians(lat2)
    dp = p2 - p1
    dl = math.radians(lng2 - lng1)
    a = math.sin(dp / 2) ** 2 + math.cos(p1) * math.cos(p2) * math.sin(dl / 2) ** 2
    return 2 * r * math.asin(math.sqrt(a))


# one trip along the streets, saved as a list of (lat, lng) points
class Route:

    def __init__(self, points):
        self.points = points
        # cumulative[i] is how many meters from the start to points[i]
        self.cumulative = [0.0]
        for (lat1, lng1), (lat2, lng2) in zip(points, points[1:]):
            self.cumulative.append(self.cumulative[-1] + distance_m(lat1, lng1, lat2, lng2))
        # total length of the trip in meters
        self.length = self.cumulative[-1]

    # where you are after driving this many meters
    def position_at(self, meters):
        # not started yet: you are at the start
        if meters <= 0:
            return self.points[0]
        # drove the whole trip: you are at the end
        if meters >= self.length:
            return self.points[-1]
        # find the two points you are between
        i = 1
        while self.cumulative[i] < meters:
            i += 1
        # how far you are between them (0 = first point, 1 = second point)
        start, end = self.cumulative[i - 1], self.cumulative[i]
        fraction = (meters - start) / (end - start) if end > start else 0
        # move that far from the first point toward the second
        (lat1, lng1), (lat2, lng2) = self.points[i - 1], self.points[i]
        return lat1 + (lat2 - lat1) * fraction, lng1 + (lng2 - lng1) * fraction


# loads the map and answers questions about the streets
class StreetGraph:

    def __init__(self, path=GRAPH_FILE):
        self.graph = ox.load_graphml(path)
        self.nodes = list(self.graph.nodes)

    # the (lat, lng) of a street point
    def position(self, node):
        data = self.graph.nodes[node]
        return data["y"], data["x"]

    # a random street point
    def random_node(self):
        return random.choice(self.nodes)

    # the street point closest to a gps position
    def nearest_node(self, lat, lng):
        return min(self.nodes, key=lambda n: distance_m(lat, lng, *self.position(n)))

    # the shortest trip along the streets from a gps position to a street point
    def route(self, from_lat, from_lng, to_node):
        # start from the street point closest to where you are
        start = self.nearest_node(from_lat, from_lng)
        # the list of street points on the shortest way
        nodes = nx.shortest_path(self.graph, start, to_node, weight="length")

        # turn the street points into (lat, lng) points, following the road shape
        points = [(from_lat, from_lng), self.position(start)]
        for u, v in zip(nodes, nodes[1:]):
            points.extend(self._edge_points(u, v)[1:])
        return Route(points)

    # the points of the road between two street points, with its curves
    def _edge_points(self, u, v):
        # if more than one road joins them, take the shortest
        edge = min(self.graph.get_edge_data(u, v).values(), key=lambda e: e["length"])
        # curved road: use all its points
        if "geometry" in edge:
            return [(lat, lng) for lng, lat in edge["geometry"].coords]
        # straight road: just the two ends
        return [self.position(u), self.position(v)]
