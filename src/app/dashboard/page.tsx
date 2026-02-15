
"use client";

import React, { useState, useEffect, useMemo } from "react";
import Link from "next/link";
import { 
  ArrowRight, 
  Clock, 
  Calendar as CalendarIcon, 
  Database, 
  RadioTower, 
  GripVertical,
  Flame,
  Trophy,
  TrendingUp,
  Brain,
  CloudSun,
  MapPin,
  Search,
  Loader2,
  Wind,
  Droplets,
  Thermometer,
  Pin,
  PinOff
} from "lucide-react";
import {
  DndContext,
  closestCenter,
  KeyboardSensor,
  PointerSensor,
  useSensor,
  useSensors,
  DragEndEvent,
} from '@dnd-kit/core';
import {
  arrayMove,
  SortableContext,
  sortableKeyboardCoordinates,
  useSortable,
  rectSortingStrategy,
} from '@dnd-kit/sortable';
import { CSS } from '@dnd-kit/utilities';

import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Progress } from "@/components/ui/progress";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Todos } from "@/components/dashboard/todos";
import { useUser, useFirestore, useDoc, useMemoFirebase } from "@/firebase";
import { doc } from "firebase/firestore";
import { format } from "date-fns";
import { setDocumentNonBlocking, updateDocumentNonBlocking } from "@/firebase/non-blocking-updates";
import { useToast } from "@/hooks/use-toast";
import { cn } from "@/lib/utils";

type CardId = 'metrics' | 'time' | 'date' | 'todos' | 'features' | 'weather';

const initialCardConfig: { id: CardId; component: React.FC; className: string }[] = [
  { id: 'metrics', component: MetricsCard, className: 'lg:col-span-3' },
  { id: 'weather', component: WeatherCard, className: 'lg:col-span-4' },
  { id: 'time', component: TimeCard, className: 'lg:col-span-2' },
  { id: 'date', component: DateCard, className: 'lg:col-span-2' },
  { id: 'todos', component: Todos, className: 'lg:col-span-4' },
  { id: 'features', component: FeaturesCard, className: 'lg:col-span-3' },
];

function SortableCard({ id, children, className }: { id: string; children: React.ReactNode; className: string }) {
  const {
    attributes,
    listeners,
    setNodeRef,
    transform,
    transition,
    isDragging,
  } = useSortable({ id });

  const style = {
    transform: CSS.Transform.toString(transform),
    transition,
    zIndex: isDragging ? 10 : undefined,
  };

  return (
    <div ref={setNodeRef} style={style} className={className}>
      <div className="relative h-full">
        <div {...attributes} {...listeners} className="absolute top-3 right-3 z-10 cursor-grab text-muted-foreground hover:text-foreground">
          <GripVertical className="h-5 w-5" />
        </div>
        {children}
      </div>
    </div>
  );
}

function MetricsCard() {
  const { user } = useUser();
  const firestore = useFirestore();
  const metricsRef = useMemoFirebase(
    () => (user ? doc(firestore, `users/${user.uid}/metrics/stats`) : null),
    [user, firestore]
  );
  
  const { data: metrics, isLoading } = useDoc<any>(metricsRef);

  const score = metrics?.score || 0;
  const streak = metrics?.streak || 0;
  const level = Math.floor(score / 100) + 1;
  const progressToNextLevel = score % 100;

  return (
    <Card className="h-full bg-gradient-to-br from-primary/10 to-accent/5 border-primary/20">
      <CardHeader className="pb-2">
        <CardTitle className="text-sm font-medium flex items-center gap-2">
          <Trophy className="h-4 w-4 text-primary" />
          Productivity Stats
        </CardTitle>
      </CardHeader>
      <CardContent>
        {isLoading ? (
          <div className="animate-pulse space-y-2">
            <div className="h-4 bg-muted rounded w-3/4"></div>
            <div className="h-8 bg-muted rounded"></div>
          </div>
        ) : (
          <div className="space-y-4">
            <div className="flex items-end justify-between">
              <div className="flex flex-col">
                <span className="text-3xl font-bold">{score}</span>
                <span className="text-xs text-muted-foreground uppercase tracking-wider">Total Points</span>
              </div>
              <div className="flex flex-col items-end">
                <span className="flex items-center gap-1 text-orange-500 font-bold">
                  <Flame className="h-4 w-4" />
                  {streak} Day Streak
                </span>
                <span className="text-[10px] text-muted-foreground uppercase">Level {level} Master</span>
              </div>
            </div>
            
            <div className="space-y-1.5">
              <div className="flex justify-between text-[10px] font-medium">
                <span>Next Level</span>
                <span>{progressToNextLevel}/100 XP</span>
              </div>
              <Progress value={progressToNextLevel} className="h-2" />
            </div>

            <div className="pt-2 flex items-center gap-2 text-xs text-muted-foreground">
              <TrendingUp className="h-3 w-3" />
              <span>You're in the top 5% of users today!</span>
            </div>
          </div>
        )}
      </CardContent>
    </Card>
  );
}

function WeatherCard() {
  const { user } = useUser();
  const firestore = useFirestore();
  const { toast } = useToast();
  const [weather, setWeather] = useState<any>(null);
  const [loading, setLoading] = useState(false);
  const [citySearch, setCitySearch] = useState("");
  const [locationName, setLocationName] = useState("Detecting...");
  const [currentCoords, setCurrentCoords] = useState<{lat: number, lon: number} | null>(null);

  const userDocRef = useMemoFirebase(
    () => (user ? doc(firestore, 'users', user.uid) : null),
    [user, firestore]
  );
  const { data: userData, isLoading: isUserDocLoading } = useDoc<any>(userDocRef);

  const pinnedLocation = userData?.preferences?.pinnedLocation;

  const fetchWeather = async (lat: number, lon: number, name?: string) => {
    setLoading(true);
    try {
      const res = await fetch(
        `https://api.open-meteo.com/v1/forecast?latitude=${lat}&longitude=${lon}&current_weather=true&daily=temperature_2m_max,temperature_2m_min,weathercode&past_days=5&timezone=auto`
      );
      const data = await res.json();
      setWeather(data);
      if (name) setLocationName(name);
      setCurrentCoords({ lat, lon });
    } catch (error) {
      console.error("Failed to fetch weather", error);
    } finally {
      setLoading(false);
    }
  };

  const detectLocation = () => {
    if (navigator.geolocation) {
      navigator.geolocation.getCurrentPosition(
        (position) => {
          fetchWeather(position.coords.latitude, position.coords.longitude, "Local Weather");
        },
        () => {
          setLocationName("Location denied");
          // If denied and no pinned, default to something
          if (!pinnedLocation) {
             fetchWeather(40.7128, -74.006, "New York, USA");
          }
        }
      );
    }
  };

  useEffect(() => {
    if (isUserDocLoading) return;

    if (pinnedLocation) {
      fetchWeather(pinnedLocation.lat, pinnedLocation.lon, pinnedLocation.name);
    } else {
      detectLocation();
    }
  }, [isUserDocLoading, pinnedLocation]);

  const handleSearch = async () => {
    if (!citySearch.trim()) return;
    setLoading(true);
    try {
      const geoRes = await fetch(
        `https://geocoding-api.open-meteo.com/v1/search?name=${encodeURIComponent(citySearch)}&count=1&language=en&format=json`
      );
      const geoData = await geoRes.json();
      if (geoData.results && geoData.results.length > 0) {
        const { latitude, longitude, name, country } = geoData.results[0];
        fetchWeather(latitude, longitude, `${name}, ${country}`);
        setCitySearch("");
      } else {
        toast({
          variant: "destructive",
          title: "City not found",
          description: "Please check the spelling and try again."
        });
      }
    } catch (error) {
      console.error("Geocoding failed", error);
    } finally {
      setLoading(false);
    }
  };

  const handlePinCity = () => {
    if (!userDocRef || !currentCoords || !locationName) return;
    
    setDocumentNonBlocking(userDocRef, {
      preferences: {
        pinnedLocation: {
          name: locationName,
          lat: currentCoords.lat,
          lon: currentCoords.lon
        }
      }
    }, { merge: true });

    toast({
      title: "City Pinned",
      description: `${locationName} is now your default weather location.`,
    });
  };

  const handleUnpinCity = () => {
    if (!userDocRef) return;
    setDocumentNonBlocking(userDocRef, {
      preferences: {
        pinnedLocation: null
      }
    }, { merge: true });
    
    toast({
      title: "Pin Removed",
      description: "Defaulting back to local detection.",
    });
  };

  const isCurrentPinned = pinnedLocation?.name === locationName;

  const getWeatherIcon = (code: number) => {
    if (code <= 3) return <CloudSun className="h-8 w-8 text-yellow-500" />;
    if (code <= 48) return <CloudSun className="h-8 w-8 text-gray-400" />;
    return <CloudSun className="h-8 w-8 text-blue-400" />;
  };

  return (
    <Card className="h-full overflow-hidden border-primary/10">
      <CardHeader className="pb-2">
        <div className="flex items-center justify-between">
          <CardTitle className="text-sm font-medium flex items-center gap-2">
            <CloudSun className="h-4 w-4 text-primary" />
            Weather Insights
          </CardTitle>
          <div className="flex items-center gap-2">
            <Input 
              placeholder="Search city..." 
              value={citySearch}
              onChange={(e) => setCitySearch(e.target.value)}
              onKeyDown={(e) => e.key === 'Enter' && handleSearch()}
              className="h-7 text-xs w-32"
            />
            <Button size="icon" variant="ghost" className="h-7 w-7" onClick={handleSearch}>
              <Search className="h-3.5 w-3.5" />
            </Button>
          </div>
        </div>
        <div className="flex items-center justify-between mt-1">
          <CardDescription className="flex items-center gap-1">
            <MapPin className="h-3 w-3" /> {locationName}
          </CardDescription>
          {weather && !loading && (
            <Button 
              variant="ghost" 
              size="icon" 
              className={cn("h-6 w-6", isCurrentPinned ? "text-primary" : "text-muted-foreground/40")}
              onClick={isCurrentPinned ? handleUnpinCity : handlePinCity}
            >
              {isCurrentPinned ? <Pin className="h-3.5 w-3.5 fill-primary" /> : <Pin className="h-3.5 w-3.5" />}
            </Button>
          )}
        </div>
      </CardHeader>
      <CardContent>
        {loading ? (
          <div className="flex h-32 items-center justify-center">
            <Loader2 className="h-6 w-6 animate-spin text-primary" />
          </div>
        ) : weather ? (
          <div className="space-y-4">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-3">
                {getWeatherIcon(weather.current_weather.weathercode)}
                <div>
                  <div className="text-3xl font-bold">{Math.round(weather.current_weather.temperature)}°C</div>
                  <div className="text-xs text-muted-foreground">Current Condition</div>
                </div>
              </div>
              <div className="grid grid-cols-2 gap-x-4 gap-y-1 text-xs">
                <div className="flex items-center gap-1 text-muted-foreground">
                  <Wind className="h-3 w-3" /> {weather.current_weather.windspeed} km/h
                </div>
                <div className="flex items-center gap-1 text-muted-foreground">
                  <Droplets className="h-3 w-3" /> {weather.current_weather.winddirection}°
                </div>
              </div>
            </div>

            <div className="space-y-2">
              <p className="text-[10px] font-semibold uppercase text-muted-foreground tracking-wider">Last 5 Days Trends</p>
              <div className="flex justify-between gap-2 overflow-x-auto pb-1">
                {weather.daily.time.slice(0, 5).map((time: string, i: number) => (
                  <div key={time} className="flex flex-col items-center gap-1 rounded-md bg-muted/50 p-2 min-w-[60px]">
                    <span className="text-[10px] text-muted-foreground">{format(new Date(time), 'EEE')}</span>
                    {getWeatherIcon(weather.daily.weathercode[i])}
                    <span className="text-xs font-bold">{Math.round(weather.daily.temperature_2m_max[i])}°</span>
                  </div>
                ))}
              </div>
            </div>
          </div>
        ) : (
          <div className="flex h-32 flex-col items-center justify-center text-center">
            <MapPin className="h-8 w-8 text-muted-foreground/30 mb-2" />
            <p className="text-sm text-muted-foreground">Enable location or search for a city.</p>
          </div>
        )}
      </CardContent>
    </Card>
  );
}

function TimeCard() {
  const [currentTime, setCurrentTime] = useState("");
  useEffect(() => {
    const timer = setInterval(() => setCurrentTime(new Date().toLocaleTimeString()), 1000);
    return () => clearInterval(timer);
  }, []);
  return (
    <Card className="h-full">
      <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
        <CardTitle className="text-sm font-medium">Current Time</CardTitle>
        <Clock className="h-4 w-4 text-muted-foreground" />
      </CardHeader>
      <CardContent>
        <div className="text-2xl font-bold">{currentTime || "Loading..."}</div>
        <p className="text-xs text-muted-foreground">Updated every second</p>
      </CardContent>
    </Card>
  );
}

function DateCard() {
  const [currentDate, setCurrentDate] = useState("");
  useEffect(() => {
    setCurrentDate(new Date().toLocaleDateString(undefined, { weekday: 'long', year: 'numeric', month: 'long', day: 'numeric' }));
  }, []);
  return (
    <Card className="h-full">
      <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
        <CardTitle className="text-sm font-medium">Today's Date</CardTitle>
        <CalendarIcon className="h-4 w-4 text-muted-foreground" />
      </CardHeader>
      <CardContent>
        <div className="text-2xl font-bold">{currentDate || "Loading..."}</div>
        <p className="text-xs text-muted-foreground">Your local date</p>
      </CardContent>
    </Card>
  );
}

function FeaturesCard() {
    const features = [
    {
      title: "Firestore Data",
      description: "Manage your app's data with our NoSQL database.",
      href: "/dashboard/firestore",
      icon: <Database className="h-6 w-6 text-primary" />,
    },
    {
      title: "AI Chat",
      description: "Talk to our real-time AI assistant.",
      href: "/dashboard/chat-history",
      icon: <RadioTower className="h-6 w-6 text-primary" />,
    },
  ];

  return (
    <Card className="h-full">
      <CardHeader>
        <CardTitle>Key Features</CardTitle>
        <CardDescription>Explore the core features of FirebaseFlow.</CardDescription>
      </CardHeader>
      <CardContent className="grid gap-4">
        {features.map((feature) => (
          <Link
            key={feature.title}
            href={feature.href}
            className="flex items-center justify-between rounded-lg border p-4 transition-all hover:bg-muted"
          >
            <div className="flex items-center gap-4">
              <div className="rounded-lg bg-muted p-2">{feature.icon}</div>
              <div>
                <p className="font-semibold">{feature.title}</p>
                <p className="text-sm text-muted-foreground">{feature.description}</p>
              </div>
            </div>
            <ArrowRight className="h-5 w-5 text-muted-foreground" />
          </Link>
        ))}
      </CardContent>
    </Card>
  );
}

export default function DashboardPage() {
  const [cardConfig, setCardConfig] = useState(initialCardConfig);

  useEffect(() => {
    try {
      const savedOrder = localStorage.getItem('dashboardCardOrder');
      if (savedOrder) {
        const parsedOrder: CardId[] = JSON.parse(savedOrder);
        const orderedConfig = parsedOrder
          .map(id => initialCardConfig.find(card => card.id === id))
          .filter((c): c is typeof initialCardConfig[0] => !!c);
        
        const newCards = initialCardConfig.filter(card => !parsedOrder.includes(card.id));
        setCardConfig([...orderedConfig, ...newCards]);

      }
    } catch (error) {
        console.error("Failed to parse card order from localStorage", error);
        setCardConfig(initialCardConfig);
    }
  }, []);

  const sensors = useSensors(
    useSensor(PointerSensor),
    useSensor(KeyboardSensor, {
      coordinateGetter: sortableKeyboardCoordinates,
    })
  );

  function handleDragEnd(event: DragEndEvent) {
    const { active, over } = event;
    if (over && active.id !== over.id) {
      setCardConfig((items) => {
        const oldIndex = items.findIndex(item => item.id === active.id);
        const newIndex = items.findIndex(item => item.id === over.id);
        const newOrder = arrayMove(items, oldIndex, newIndex);
        
        try {
            localStorage.setItem('dashboardCardOrder', JSON.stringify(newOrder.map(item => item.id)));
        } catch (error) {
            console.error("Failed to save card order to localStorage", error);
        }

        return newOrder;
      });
    }
  }

  const cardIds = useMemo(() => cardConfig.map(c => c.id), [cardConfig]);

  return (
    <>
      <div className="flex items-center justify-between">
        <h1 className="text-lg font-semibold md:text-2xl">Dashboard</h1>
      </div>
      
      <DndContext
        sensors={sensors}
        collisionDetection={closestCenter}
        onDragEnd={handleDragEnd}
      >
        <SortableContext items={cardIds} strategy={rectSortingStrategy}>
          <div className="grid gap-6 md:grid-cols-2 lg:grid-cols-7">
            {cardConfig.map(({ id, component: Component, className }) => (
              <SortableCard key={id} id={id} className={className}>
                 <Component />
              </SortableCard>
            ))}
          </div>
        </SortableContext>
      </DndContext>
    </>
  );
}
