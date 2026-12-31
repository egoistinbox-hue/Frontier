/*============================================================================================================================================
                                                    ROLLINGSTOCKCORE.GENERATED.CPP
============================================================================================================================================*/
// 🧩 Machine translation of the web rolling stock generator. Do not edit: rerun Automation/TranslateRollingStock.mjs after changing the source

//------------------------------------------------------------------------------------------------------------------------
//                                                        INCLUDES
//------------------------------------------------------------------------------------------------------------------------

#include "Engine/GeometrySpace/Procedural/RollingStock/ScriptValue.h"

namespace Frontier::GeometrySpace::RollingStock::Script
{

//------------------------------------------------------------------------------------------------------------------------
//                                                     PROPERTY KEYS
//------------------------------------------------------------------------------------------------------------------------

static const uint32_t K_LongCount = Intern("LongCount");
static const uint32_t K_RingCount = Intern("RingCount");
static const uint32_t K_Span = Intern("Span");
static const uint32_t K_HalfWidth = Intern("HalfWidth");
static const uint32_t K_HalfHeight = Intern("HalfHeight");
static const uint32_t K_FrameCount = Intern("FrameCount");
static const uint32_t K_Cases = Intern("Cases");
static const uint32_t K_Name = Intern("Name");
static const uint32_t K_Extend = Intern("Extend");
static const uint32_t K_Colour = Intern("Colour");
static const uint32_t K_Roughness = Intern("Roughness");
static const uint32_t K_Metalness = Intern("Metalness");
static const uint32_t K_Occlusion = Intern("Occlusion");
static const uint32_t K_Paint = Intern("Paint");
static const uint32_t K_Livery = Intern("Livery");
static const uint32_t K_Glass = Intern("Glass");
static const uint32_t K_Underbody = Intern("Underbody");
static const uint32_t K_PaintedSteel = Intern("PaintedSteel");
static const uint32_t K_BlackEnamel = Intern("BlackEnamel");
static const uint32_t K_SmokeboxBlack = Intern("SmokeboxBlack");
static const uint32_t K_CastSteel = Intern("CastSteel");
static const uint32_t K_TruckPaint = Intern("TruckPaint");
static const uint32_t K_DarkSteel = Intern("DarkSteel");
static const uint32_t K_WheelTread = Intern("WheelTread");
static const uint32_t K_WheelBody = Intern("WheelBody");
static const uint32_t K_WheelWhite = Intern("WheelWhite");
static const uint32_t K_Rubber = Intern("Rubber");
static const uint32_t K_Chrome = Intern("Chrome");
static const uint32_t K_Brass = Intern("Brass");
static const uint32_t K_Copper = Intern("Copper");
static const uint32_t K_Stainless = Intern("Stainless");
static const uint32_t K_Aluminium = Intern("Aluminium");
static const uint32_t K_Galvanised = Intern("Galvanised");
static const uint32_t K_Ceramic = Intern("Ceramic");
static const uint32_t K_CeramicGrey = Intern("CeramicGrey");
static const uint32_t K_RoofEquipment = Intern("RoofEquipment");
static const uint32_t K_Grille = Intern("Grille");
static const uint32_t K_Cable = Intern("Cable");
static const uint32_t K_SafetyYellow = Intern("SafetyYellow");
static const uint32_t K_SignalRed = Intern("SignalRed");
static const uint32_t K_WarmWhite = Intern("WarmWhite");
static const uint32_t K_Timber = Intern("Timber");
static const uint32_t K_TimberDark = Intern("TimberDark");
static const uint32_t K_Coal = Intern("Coal");
static const uint32_t K_Canvas = Intern("Canvas");
static const uint32_t K_Bellows = Intern("Bellows");
static const uint32_t K_InteriorPanel = Intern("InteriorPanel");
static const uint32_t K_InteriorTimber = Intern("InteriorTimber");
static const uint32_t K_InteriorFloor = Intern("InteriorFloor");
static const uint32_t K_LampWhite = Intern("LampWhite");
static const uint32_t K_Luminous = Intern("Luminous");
static const uint32_t K_LampRed = Intern("LampRed");
static const uint32_t K_LampStrip = Intern("LampStrip");
static const uint32_t K_DisplayAmber = Intern("DisplayAmber");
static const uint32_t K_TornSteel = Intern("TornSteel");
static const uint32_t K_RibSteel = Intern("RibSteel");
static const uint32_t K_Insulation = Intern("Insulation");
static const uint32_t K_CargoSteel = Intern("CargoSteel");
static const uint32_t K_Position = Intern("Position");
static const uint32_t K_Normal = Intern("Normal");
static const uint32_t K_Rest = Intern("Rest");
static const uint32_t K_Tint = Intern("Tint");
static const uint32_t K_Finishing = Intern("Finishing");
static const uint32_t K_Damage = Intern("Damage");
static const uint32_t K_Index = Intern("Index");
static const uint32_t K_VertexCount = Intern("VertexCount");
static const uint32_t K_IndexCount = Intern("IndexCount");
static const uint32_t K_Finish = Intern("Finish");
static const uint32_t K_Soot = Intern("Soot");
static const uint32_t K_Rust = Intern("Rust");
static const uint32_t K_Active = Intern("Active");
static const uint32_t K_Within = Intern("Within");
static const uint32_t K_Widen = Intern("Widen");
static const uint32_t K_length = Intern("length");
static const uint32_t K_constructor = Intern("constructor");
static const uint32_t K_set = Intern("set");
static const uint32_t K_PlacedVertex = Intern("PlacedVertex");
static const uint32_t K_Vertex = Intern("Vertex");
static const uint32_t K_Triangle = Intern("Triangle");
static const uint32_t K_Quad = Intern("Quad");
static const uint32_t K_Box = Intern("Box");
static const uint32_t K_push = Intern("push");
static const uint32_t K_Lathe = Intern("Lathe");
static const uint32_t K_Cylinder = Intern("Cylinder");
static const uint32_t K_Dome = Intern("Dome");
static const uint32_t K_Tube = Intern("Tube");
static const uint32_t K_Spring = Intern("Spring");
static const uint32_t K_Prism = Intern("Prism");
static const uint32_t K_reverse = Intern("reverse");
static const uint32_t K_map = Intern("map");
static const uint32_t K_Points = Intern("Points");
static const uint32_t K_Triangles = Intern("Triangles");
static const uint32_t K_forEach = Intern("forEach");
static const uint32_t K_RefineLongEdges = Intern("RefineLongEdges");
static const uint32_t K_QueryStruck = Intern("QueryStruck");
static const uint32_t K_get = Intern("get");
static const uint32_t K_subarray = Intern("subarray");
static const uint32_t K_pop = Intern("pop");
static const uint32_t K_DeformFrom = Intern("DeformFrom");
static const uint32_t K_slice = Intern("slice");
static const uint32_t K_Displace = Intern("Displace");
static const uint32_t K_Finalize = Intern("Finalize");
static const uint32_t K_flat = Intern("flat");
static const uint32_t K_some = Intern("some");
static const uint32_t K_reduce = Intern("reduce");
static const uint32_t K_splice = Intern("splice");
static const uint32_t K_Axles = Intern("Axles");
static const uint32_t K_Radius = Intern("Radius");
static const uint32_t K_WheelStyle = Intern("WheelStyle");
static const uint32_t K_Discs = Intern("Discs");
static const uint32_t K_concat = Intern("concat");
static const uint32_t K_ArchBar = Intern("ArchBar");
static const uint32_t K_Label = Intern("Label");
static const uint32_t K_Construct = Intern("Construct");
static const uint32_t K_ThreePieceFreight = Intern("ThreePieceFreight");
static const uint32_t K_Y25Freight = Intern("Y25Freight");
static const uint32_t K_EqualizerPassenger = Intern("EqualizerPassenger");
static const uint32_t K_SixWheelHeavyweight = Intern("SixWheelHeavyweight");
static const uint32_t K_CoilSprungExpress = Intern("CoilSprungExpress");
static const uint32_t K_AirSprungHighSpeed = Intern("AirSprungHighSpeed");
static const uint32_t K_InboardMetro = Intern("InboardMetro");
static const uint32_t K_DieselSwingHanger = Intern("DieselSwingHanger");
static const uint32_t K_ElectricLocomotive = Intern("ElectricLocomotive");
static const uint32_t K_StreetcarResilient = Intern("StreetcarResilient");
static const uint32_t K_SingleTruckTram = Intern("SingleTruckTram");
static const uint32_t K_Chassis = Intern("Chassis");
static const uint32_t K_WheelSet = Intern("WheelSet");
static const uint32_t K_AxlePositions = Intern("AxlePositions");
static const uint32_t K_WheelRadius = Intern("WheelRadius");
static const uint32_t K_Length = Intern("Length");
static const uint32_t K_SillY = Intern("SillY");
static const uint32_t K_ClearSpans = Intern("ClearSpans");
static const uint32_t K_Era = Intern("Era");
static const uint32_t K_Range = Intern("Range");
static const uint32_t K_Chance = Intern("Chance");
static const uint32_t K_Next = Intern("Next");
static const uint32_t K_TrussRods = Intern("TrussRods");
static const uint32_t K_From = Intern("From");
static const uint32_t K_To = Intern("To");
static const uint32_t K_FloorY = Intern("FloorY");
static const uint32_t K_CeilingY = Intern("CeilingY");
static const uint32_t K_Avoid = Intern("Avoid");
static const uint32_t K_every = Intern("every");
static const uint32_t K_Seat = Intern("Seat");
static const uint32_t K_Layout = Intern("Layout");
static const uint32_t K_WindowPitch = Intern("WindowPitch");
static const uint32_t K_WindowWidth = Intern("WindowWidth");
static const uint32_t K_Width = Intern("Width");
static const uint32_t K_Front = Intern("Front");
static const uint32_t K_Reach = Intern("Reach");
static const uint32_t K_Rear = Intern("Rear");
static const uint32_t K_Height = Intern("Height");
static const uint32_t K_Trim = Intern("Trim");
static const uint32_t K_Skirted = Intern("Skirted");
static const uint32_t K_CantrailY = Intern("CantrailY");
static const uint32_t K_X = Intern("X");
static const uint32_t K_Doors = Intern("Doors");
static const uint32_t K_CabFront = Intern("CabFront");
static const uint32_t K_CabRear = Intern("CabRear");
static const uint32_t K_sort = Intern("sort");
static const uint32_t K_WindowLow = Intern("WindowLow");
static const uint32_t K_WindowHigh = Intern("WindowHigh");
static const uint32_t K_Plane = Intern("Plane");
static const uint32_t K_Pane = Intern("Pane");
static const uint32_t K_U = Intern("U");
static const uint32_t K_V = Intern("V");
static const uint32_t K_HalfU = Intern("HalfU");
static const uint32_t K_HalfV = Intern("HalfV");
static const uint32_t K_Depth = Intern("Depth");
static const uint32_t K_Nested = Intern("Nested");
static const uint32_t K_UpperWindows = Intern("UpperWindows");
static const uint32_t K_Low = Intern("Low");
static const uint32_t K_High = Intern("High");
static const uint32_t K_WindowRadius = Intern("WindowRadius");
static const uint32_t K_Arch = Intern("Arch");
static const uint32_t K_WindowArch = Intern("WindowArch");
static const uint32_t K_Skew = Intern("Skew");
static const uint32_t K_WindowSkew = Intern("WindowSkew");
static const uint32_t K_Clerestory = Intern("Clerestory");
static const uint32_t K_RoofY = Intern("RoofY");
static const uint32_t K_BogieX = Intern("BogieX");
static const uint32_t K_Windshield = Intern("Windshield");
static const uint32_t K_OpenFront = Intern("OpenFront");
static const uint32_t K_OpenRear = Intern("OpenRear");
static const uint32_t K_Margin = Intern("Margin");
static const uint32_t K_Split = Intern("Split");
static const uint32_t K_Taper = Intern("Taper");
static const uint32_t K_Style = Intern("Style");
static const uint32_t K_CentreX = Intern("CentreX");
static const uint32_t K_Section = Intern("Section");
static const uint32_t K_Category = Intern("Category");
static const uint32_t K_SillInset = Intern("SillInset");
static const uint32_t K_SillRadius = Intern("SillRadius");
static const uint32_t K_CantInset = Intern("CantInset");
static const uint32_t K_RoofExponent = Intern("RoofExponent");
static const uint32_t K_Apertures = Intern("Apertures");
static const uint32_t K_Reliefs = Intern("Reliefs");
static const uint32_t K_SkinFinish = Intern("SkinFinish");
static const uint32_t K_LinerFinish = Intern("LinerFinish");
static const uint32_t K_Thickness = Intern("Thickness");
static const uint32_t K_RibPitch = Intern("RibPitch");
static const uint32_t K_GlassLoss = Intern("GlassLoss");
static const uint32_t K_Hulls = Intern("Hulls");
static const uint32_t K_RunningGear = Intern("RunningGear");
static const uint32_t K_Bogie = Intern("Bogie");
static const uint32_t K_AnchorX = Intern("AnchorX");
static const uint32_t K_Couplings = Intern("Couplings");
static const uint32_t K_Gangway = Intern("Gangway");
static const uint32_t K_Lettering = Intern("Lettering");
static const uint32_t K_WireContact = Intern("WireContact");
static const uint32_t K_Fit = Intern("Fit");
static const uint32_t K_Branch = Intern("Branch");
static const uint32_t K_filter = Intern("filter");
static const uint32_t K_SidePoint = Intern("SidePoint");
static const uint32_t K_Extra = Intern("Extra");
static const uint32_t K_FrontPoint = Intern("FrontPoint");
static const uint32_t K_Point = Intern("Point");
static const uint32_t K_charCodeAt = Intern("charCodeAt");
static const uint32_t K_Cursor = Intern("Cursor");
static const uint32_t K_Origin = Intern("Origin");
static const uint32_t K_Integer = Intern("Integer");
static const uint32_t K_Choose = Intern("Choose");
static const uint32_t K_toString = Intern("toString");
static const uint32_t K_padStart = Intern("padStart");
static const uint32_t K_Drivers = Intern("Drivers");
static const uint32_t K_PilotAxles = Intern("PilotAxles");
static const uint32_t K_TrailingAxles = Intern("TrailingAxles");
static const uint32_t K_BoilerRadius = Intern("BoilerRadius");
static const uint32_t K_BoilerY = Intern("BoilerY");
static const uint32_t K_Deflectors = Intern("Deflectors");
static const uint32_t K_Pilot = Intern("Pilot");
static const uint32_t K_Painted = Intern("Painted");
static const uint32_t K_Domes = Intern("Domes");
static const uint32_t K_TenderLength = Intern("TenderLength");
static const uint32_t K_TenderBogie = Intern("TenderBogie");
static const uint32_t K_Coupling = Intern("Coupling");
static const uint32_t K_CrankRadius = Intern("CrankRadius");
static const uint32_t K_RodLength = Intern("RodLength");
static const uint32_t K_MainAxle = Intern("MainAxle");
static const uint32_t K_CylinderY = Intern("CylinderY");
static const uint32_t K_SideRod = Intern("SideRod");
static const uint32_t K_MainRod = Intern("MainRod");
static const uint32_t K_Crosshead = Intern("Crosshead");
static const uint32_t K_flatMap = Intern("flatMap");
static const uint32_t K_Custom = Intern("Custom");
static const uint32_t K_Gear = Intern("Gear");
static const uint32_t K_LiveryPattern = Intern("LiveryPattern");
static const uint32_t K_Y = Intern("Y");
static const uint32_t K_Side = Intern("Side");
static const uint32_t K_Boxcar = Intern("Boxcar");
static const uint32_t K_Direction = Intern("Direction");
static const uint32_t K_Pitch = Intern("Pitch");
static const uint32_t K_Modern = Intern("Modern");
static const uint32_t K_TankCar = Intern("TankCar");
static const uint32_t K_OpenHopper = Intern("OpenHopper");
static const uint32_t K_ContainerFlat = Intern("ContainerFlat");
static const uint32_t K_L = Intern("L");
static const uint32_t K_Genes = Intern("Genes");
static const uint32_t K_Rake = Intern("Rake");
static const uint32_t K_Chin = Intern("Chin");
static const uint32_t K_WireY = Intern("WireY");
static const uint32_t K_PreWar = Intern("PreWar");
static const uint32_t K_PostWar = Intern("PostWar");
static const uint32_t K_Tram = Intern("Tram");
static const uint32_t K_split = Intern("split");
static const uint32_t K_join = Intern("join");
static const uint32_t K_StripeWidth = Intern("StripeWidth");
static const uint32_t K_Slant = Intern("Slant");
static const uint32_t K_Operator = Intern("Operator");
static const uint32_t K_Initials = Intern("Initials");
static const uint32_t K_SymbolIndex = Intern("SymbolIndex");
static const uint32_t K_ClassName = Intern("ClassName");
static const uint32_t K_Pattern = Intern("Pattern");
static const uint32_t K_Body = Intern("Body");
static const uint32_t K_Second = Intern("Second");
static const uint32_t K_Stripe = Intern("Stripe");
static const uint32_t K_Roof = Intern("Roof");
static const uint32_t K_BandLow = Intern("BandLow");
static const uint32_t K_BandHigh = Intern("BandHigh");
static const uint32_t K_StripeY = Intern("StripeY");
static const uint32_t K_Bare = Intern("Bare");
static const uint32_t K_Gloss = Intern("Gloss");
static const uint32_t K_LetterColour = Intern("LetterColour");
static const uint32_t K_Z = Intern("Z");
static const uint32_t K_Arc = Intern("Arc");
static const uint32_t K_SideEnd = Intern("SideEnd");
static const uint32_t K_FloorEnd = Intern("FloorEnd");
static const uint32_t K_Wedge = Intern("Wedge");
static const uint32_t K_Duckbill = Intern("Duckbill");
static const uint32_t K_Bulldog = Intern("Bulldog");
static const uint32_t K_Wall = Intern("Wall");
static const uint32_t K_Bowed = Intern("Bowed");
static const uint32_t K_Cab = Intern("Cab");
static const uint32_t K_Round = Intern("Round");
static const uint32_t K_Dish = Intern("Dish");
static const uint32_t K_Push = Intern("Push");
static const uint32_t K_Top = Intern("Top");
static const uint32_t K_Bottom = Intern("Bottom");
static const uint32_t K_Blunt = Intern("Blunt");
static const uint32_t K_HeavyweightCoach = Intern("HeavyweightCoach");
static const uint32_t K_Stream = Intern("Stream");
static const uint32_t K_StreamlinedCoach = Intern("StreamlinedCoach");
static const uint32_t K_ObservationCar = Intern("ObservationCar");
static const uint32_t K_ExpressCoach = Intern("ExpressCoach");
static const uint32_t K_UnitCab = Intern("UnitCab");
static const uint32_t K_Nose = Intern("Nose");
static const uint32_t K_UnitTrailer = Intern("UnitTrailer");
static const uint32_t K_MetroCar = Intern("MetroCar");
static const uint32_t K_HighSpeedPower = Intern("HighSpeedPower");
static const uint32_t K_HighSpeedTrailer = Intern("HighSpeedTrailer");
static const uint32_t K_HeritageTram = Intern("HeritageTram");
static const uint32_t K_BogieTram = Intern("BogieTram");
static const uint32_t K_ArticulatedTramSection = Intern("ArticulatedTramSection");
static const uint32_t K_RailcarUnit = Intern("RailcarUnit");
static const uint32_t K_HighSpeed = Intern("HighSpeed");
static const uint32_t K_Regional = Intern("Regional");
static const uint32_t K_Metro = Intern("Metro");
static const uint32_t K_LowFloor = Intern("LowFloor");
static const uint32_t K_InterwarTram = Intern("InterwarTram");
static const uint32_t K_StreamlinedTram = Intern("StreamlinedTram");
static const uint32_t K_ArticulatedTram = Intern("ArticulatedTram");
static const uint32_t K_LowFloorTram = Intern("LowFloorTram");
static const uint32_t K_RegionalCab = Intern("RegionalCab");
static const uint32_t K_RegionalTrailer = Intern("RegionalTrailer");
static const uint32_t K_BilevelCab = Intern("BilevelCab");
static const uint32_t K_BilevelTrailer = Intern("BilevelTrailer");
static const uint32_t K_Railcar = Intern("Railcar");
static const uint32_t K_SteamLocomotive = Intern("SteamLocomotive");
static const uint32_t K_SteamTender = Intern("SteamTender");
static const uint32_t K_CabUnitDiesel = Intern("CabUnitDiesel");
static const uint32_t K_BoosterDiesel = Intern("BoosterDiesel");
static const uint32_t K_HoodDiesel = Intern("HoodDiesel");
static const uint32_t K_PostWarElectric = Intern("PostWarElectric");
static const uint32_t K_ModernElectric = Intern("ModernElectric");
static const uint32_t K_BoxcabElectric = Intern("BoxcabElectric");
static const uint32_t K_StainlessElectric = Intern("StainlessElectric");
static const uint32_t K_Period = Intern("Period");
static const uint32_t K_Speed = Intern("Speed");
static const uint32_t K_Cars = Intern("Cars");
static const uint32_t K_MetroUnit = Intern("MetroUnit");
static const uint32_t K_RegionalUnit = Intern("RegionalUnit");
static const uint32_t K_BilevelUnit = Intern("BilevelUnit");
static const uint32_t K_HighSpeedSet = Intern("HighSpeedSet");
static const uint32_t K_ModernFreight = Intern("ModernFreight");
static const uint32_t K_ElectricExpress = Intern("ElectricExpress");
static const uint32_t K_StreamlinedDiesel = Intern("StreamlinedDiesel");
static const uint32_t K_HoodFreight = Intern("HoodFreight");
static const uint32_t K_SteamPassenger = Intern("SteamPassenger");
static const uint32_t K_SteamFreight = Intern("SteamFreight");
static const uint32_t K_InterurbanTrain = Intern("InterurbanTrain");
static const uint32_t K_PushPullRegional = Intern("PushPullRegional");
static const uint32_t K_BilevelPushPull = Intern("BilevelPushPull");
static const uint32_t K_ContainerExpress = Intern("ContainerExpress");
static const uint32_t K_UnitTankTrain = Intern("UnitTankTrain");
static const uint32_t K_ElectricFreight = Intern("ElectricFreight");
static const uint32_t K_DieselExpress = Intern("DieselExpress");
static const uint32_t K_StainlessElectricExpress = Intern("StainlessElectricExpress");
static const uint32_t K_BranchLocal = Intern("BranchLocal");
static const uint32_t K_BoxcabExpress = Intern("BoxcabExpress");
static const uint32_t K_DoubleHeadedSteam = Intern("DoubleHeadedSteam");
static const uint32_t K_CoalDrag = Intern("CoalDrag");
static const uint32_t K_MixedTrain = Intern("MixedTrain");
static const uint32_t K_Displacement = Intern("Displacement");
static const uint32_t K_Channels = Intern("Channels");
static const uint32_t K_RowMean = Intern("RowMean");
static const uint32_t K_VertexTotal = Intern("VertexTotal");
static const uint32_t K_Header = Intern("Header");
static const uint32_t K_Wx = Intern("Wx");
static const uint32_t K_Wt = Intern("Wt");
static const uint32_t K_Loads = Intern("Loads");
static const uint32_t K_Repository = Intern("Repository");
static const uint32_t K_MidY = Intern("MidY");
static const uint32_t K_Case = Intern("Case");
static const uint32_t K_LocusX = Intern("LocusX");
static const uint32_t K_findIndex = Intern("findIndex");
static const uint32_t K_Reversed = Intern("Reversed");
static const uint32_t K_Mirrored = Intern("Mirrored");
static const uint32_t K_Severity = Intern("Severity");
static const uint32_t K_Accumulate = Intern("Accumulate");
static const uint32_t K_Pristine = Intern("Pristine");
static const uint32_t K_Stance = Intern("Stance");
static const uint32_t K_SeveredGangways = Intern("SeveredGangways");
static const uint32_t K_Weathered = Intern("Weathered");
static const uint32_t K_Abandoned = Intern("Abandoned");
static const uint32_t K_Derailed = Intern("Derailed");
static const uint32_t K_Tilted = Intern("Tilted");
static const uint32_t K_Overturned = Intern("Overturned");
static const uint32_t K_Collided = Intern("Collided");
static const uint32_t K_Jackknifed = Intern("Jackknifed");
static const uint32_t K_TornOpen = Intern("TornOpen");
static const uint32_t K_BurntOut = Intern("BurntOut");
static const uint32_t K_Rise = Intern("Rise");
static const uint32_t K_Energy = Intern("Energy");
static const uint32_t K_Along = Intern("Along");
static const uint32_t K_Lateral = Intern("Lateral");
static const uint32_t K_Vertical = Intern("Vertical");
static const uint32_t K_Yaw = Intern("Yaw");
static const uint32_t K_Roll = Intern("Roll");
static const uint32_t K_Bogies = Intern("Bogies");
static const uint32_t K_BogieCount = Intern("BogieCount");
static const uint32_t K_Shed = Intern("Shed");
static const uint32_t K_Knuckle = Intern("Knuckle");
static const uint32_t K_Setback = Intern("Setback");
static const uint32_t K_ConstructFixed = Intern("ConstructFixed");
static const uint32_t K_ScrewLink = Intern("ScrewLink");
static const uint32_t K_Automatic = Intern("Automatic");
static const uint32_t K_Drawbar = Intern("Drawbar");
static const uint32_t K_TramLink = Intern("TramLink");
static const uint32_t K_ArticulatedJoint = Intern("ArticulatedJoint");
static const uint32_t K_Surface = Intern("Surface");
static const uint32_t K_Breakage = Intern("Breakage");
static const uint32_t K_fill = Intern("fill");
static const uint32_t K_Nz = Intern("Nz");
static const uint32_t K_Ny = Intern("Ny");
static const uint32_t K_P = Intern("P");
static const uint32_t K_N = Intern("N");
static const uint32_t K_Toward = Intern("Toward");
static const uint32_t K_Owner = Intern("Owner");
static const uint32_t K_keys = Intern("keys");
static const uint32_t K_has = Intern("has");
static const uint32_t K_add = Intern("add");
static const uint32_t K_find = Intern("find");
static const uint32_t K_LeafFinish = Intern("LeafFinish");
static const uint32_t K_delete = Intern("delete");
static const uint32_t K_Place = Intern("Place");
static const uint32_t K_Entry = Intern("Entry");
static const uint32_t K_Aspect = Intern("Aspect");
static const uint32_t K_Column = Intern("Column");
static const uint32_t K_Row = Intern("Row");
static const uint32_t K_Solid = Intern("Solid");
static const uint32_t K_Seed = Intern("Seed");
static const uint32_t K_Consist = Intern("Consist");
static const uint32_t K_CarCount = Intern("CarCount");
static const uint32_t K_Overrides = Intern("Overrides");
static const uint32_t K_CarType = Intern("CarType");
static const uint32_t K_VehicleNumber = Intern("VehicleNumber");
static const uint32_t K_Spacing = Intern("Spacing");
static const uint32_t K_TotalLength = Intern("TotalLength");
static const uint32_t K_Surfaces = Intern("Surfaces");
static const uint32_t K_Atlas = Intern("Atlas");
static const uint32_t K_TriangleCount = Intern("TriangleCount");
static const uint32_t K_Text = Intern("Text");
static const uint32_t K_Key = Intern("Key");
static const uint32_t K_Shift = Intern("Shift");
static const uint32_t K_Number = Intern("Number");
static const uint32_t K_Symbol = Intern("Symbol");
static const uint32_t K_Class = Intern("Class");
static const uint32_t K_Vehicle = Intern("Vehicle");
static const uint32_t K_Type = Intern("Type");
static const uint32_t K_Glazing = Intern("Glazing");
static const uint32_t K_CouplingShift = Intern("CouplingShift");
static const uint32_t K_GangwayReach = Intern("GangwayReach");
static const uint32_t K_Band = Intern("Band");
static const uint32_t K_Struck = Intern("Struck");
static const uint32_t K_Ground = Intern("Ground");
static const uint32_t K_buffer = Intern("buffer");
static const uint32_t K_byteOffset = Intern("byteOffset");
static const uint32_t K_byteLength = Intern("byteLength");
static const uint32_t K_CarTypes = Intern("CarTypes");
static const uint32_t K_Consists = Intern("Consists");
static const uint32_t K_ConstructTrain = Intern("ConstructTrain");
static const uint32_t K_CrashFieldHeader = Intern("CrashFieldHeader");
static const uint32_t K_CrashFieldRepository = Intern("CrashFieldRepository");
static const uint32_t K_DamageDefinitions = Intern("DamageDefinitions");
static const uint32_t K_FingerprintTrain = Intern("FingerprintTrain");
static const uint32_t K_ResolveConsist = Intern("ResolveConsist");

//------------------------------------------------------------------------------------------------------------------------
//                                                     TEXT CONSTANTS
//------------------------------------------------------------------------------------------------------------------------

static const Value S_0 = Str("EndCrush");
static const Value S_1 = Str("Rigid");
static const Value S_2 = Str("SideIntrusion");
static const Value S_3 = Str("Rollover");
static const Value S_4 = Str("Clamp");
static const Value S_5 = Str("RoofCollapse");
static const Value S_6 = Str("Jackknife");
static const Value S_7 = Str("RipOpen");
static const Value S_8 = Str("Blast");
static const Value S_9 = Str("X");
static const Value S_10 = Str("Y");
static const Value S_11 = Str("Z");
static const Value S_12 = Str("Plate");
static const Value S_13 = Str("Air");
static const Value S_14 = Str("Arch-bar truck");
static const Value S_15 = Str("Spoked");
static const Value S_16 = Str("Three-piece cast truck");
static const Value S_17 = Str("Y25 freight bogie");
static const Value S_18 = Str("Equalizer passenger truck");
static const Value S_19 = Str("Six-wheel heavyweight truck");
static const Value S_20 = Str("Coil-sprung express bogie");
static const Value S_21 = Str("Coil");
static const Value S_22 = Str("Air-sprung high-speed bogie");
static const Value S_23 = Str("Inboard-bearing metro bogie");
static const Value S_24 = Str("Swing-hanger diesel truck");
static const Value S_25 = Str("Electric locomotive bogie");
static const Value S_26 = Str("Resilient-wheel tram truck");
static const Value S_27 = Str("Rigid single-truck tram gear");
static const Value S_28 = Str("InboardMetro");
static const Value S_29 = Str("StreetcarResilient");
static const Value S_30 = Str("Modern");
static const Value S_31 = Str("SingleArm");
static const Value S_32 = Str("PreWar");
static const Value S_33 = Str("PostWar");
static const Value S_34 = Str("Longitudinal");
static const Value S_35 = Str("Compartment");
static const Value S_36 = Str("Right");
static const Value S_37 = Str("Left");
static const Value S_38 = Str("Leaf");
static const Value S_39 = Str("Glass");
static const Value S_40 = Str("Void");
static const Value S_41 = Str("Front");
static const Value S_42 = Str("Rear");
static const Value S_43 = Str("Round");
static const Value S_44 = Str("Body");
static const Value S_45 = Str("Interior");
static const Value S_46 = Str("");
static const Value S_47 = Str("Underframe");
static const Value S_48 = Str("Extra");
static const Value S_49 = Str("Bulldog");
static const Value S_50 = Str("0");
static const Value S_51 = Str(" ");
static const Value S_52 = Str("-");
static const Value S_53 = Str("ArchBar");
static const Value S_54 = Str("EqualizerPassenger");
static const Value S_55 = Str("ThreePieceFreight");
static const Value S_56 = Str("Knuckle");
static const Value S_57 = Str("ScrewLink");
static const Value S_58 = Str("Cylinder");
static const Value S_59 = Str("Wall");
static const Value S_60 = Str("Bowed");
static const Value S_61 = Str("DrivingWheels");
static const Value S_62 = Str("PilotTruck");
static const Value S_63 = Str("TrailingTruck");
static const Value S_64 = Str(" steam locomotive");
static const Value S_65 = Str("Drawbar");
static const Value S_66 = Str("Absent");
static const Value S_67 = Str("Number");
static const Value S_68 = Str("Roof");
static const Value S_69 = Str("Bogie tender");
static const Value S_70 = Str("Operator");
static const Value S_71 = Str("Vehicle");
static const Value S_72 = Str("Around");
static const Value S_73 = Str("Boxcar");
static const Value S_74 = Str("Symbol");
static const Value S_75 = Str("Dish");
static const Value S_76 = Str("Tank car");
static const Value S_77 = Str("Open hopper");
static const Value S_78 = Str("Container flat");
static const Value S_79 = Str("Booster unit diesel");
static const Value S_80 = Str("Bulldog-nose diesel");
static const Value S_81 = Str("DieselSwingHanger");
static const Value S_82 = Str("Diaphragm");
static const Value S_83 = Str("Hood-unit diesel");
static const Value S_84 = Str("Cab");
static const Value S_85 = Str("Tram");
static const Value S_86 = Str("Electric locomotive");
static const Value S_87 = Str("Post-war electric locomotive");
static const Value S_88 = Str("ElectricLocomotive");
static const Value S_89 = Str("Class");
static const Value S_90 = Str("Diamond");
static const Value S_91 = Str("Aster");
static const Value S_92 = Str("Brenn");
static const Value S_93 = Str("Calder");
static const Value S_94 = Str("Dorn");
static const Value S_95 = Str("Elster");
static const Value S_96 = Str("Fenmoor");
static const Value S_97 = Str("Grau");
static const Value S_98 = Str("Halden");
static const Value S_99 = Str("Ister");
static const Value S_100 = Str("Karst");
static const Value S_101 = Str("Linden");
static const Value S_102 = Str("Morava");
static const Value S_103 = Str("Norrland");
static const Value S_104 = Str("Ostmark");
static const Value S_105 = Str("Pell");
static const Value S_106 = Str("Quarry");
static const Value S_107 = Str("Rhone");
static const Value S_108 = Str("Sund");
static const Value S_109 = Str("Tarn");
static const Value S_110 = Str("Ulmer");
static const Value S_111 = Str("Vallen");
static const Value S_112 = Str("Wend");
static const Value S_113 = Str("Yarrow");
static const Value S_114 = Str("Zell");
static const Value S_115 = Str("& Western");
static const Value S_116 = Str("Valley Railway");
static const Value S_117 = Str("Central");
static const Value S_118 = Str("& Coast");
static const Value S_119 = Str("Great Northern");
static const Value S_120 = Str("State Railway");
static const Value S_121 = Str("National");
static const Value S_122 = Str("Lines");
static const Value S_123 = Str("Pacific");
static const Value S_124 = Str("Railways");
static const Value S_125 = Str("Overland");
static const Value S_126 = Str("Limited");
static const Value S_127 = Str("Rail");
static const Value S_128 = Str("Link");
static const Value S_129 = Str("Express");
static const Value S_130 = Str("Regio");
static const Value S_131 = Str("Connect");
static const Value S_132 = Str("Bahn");
static const Value S_133 = Str("Tramways");
static const Value S_134 = Str("Transit");
static const Value S_135 = Str("City Lines");
static const Value S_136 = Str("Stadtbahn");
static const Value S_137 = Str("Metro");
static const Value S_138 = Str("Street Railway");
static const Value S_139 = Str("Series");
static const Value S_140 = Str("Type");
static const Value S_141 = Str("Serif");
static const Value S_142 = Str("#e2b75a");
static const Value S_143 = Str("#efe3c2");
static const Value S_144 = Str("Condensed");
static const Value S_145 = Str("#1b1b1d");
static const Value S_146 = Str("#f0e6c8");
static const Value S_147 = Str("#e9b949");
static const Value S_148 = Str("#f4f4f0");
static const Value S_149 = Str("Grotesk");
static const Value S_150 = Str("#1d2126");
static const Value S_151 = Str("#f5f6f4");
static const Value S_152 = Str("#f5f1e4");
static const Value S_153 = Str("Along");
static const Value S_154 = Str("HighSpeed");
static const Value S_155 = Str("Bilevel");
static const Value S_156 = Str("Regional");
static const Value S_157 = Str("Heritage");
static const Value S_158 = Str("Interwar");
static const Value S_159 = Str("LowFloor");
static const Value S_160 = Str("Transverse");
static const Value S_161 = Str("Length");
static const Value S_162 = Str("Heavyweight coach");
static const Value S_163 = Str("Truss");
static const Value S_164 = Str("Streamlined coach");
static const Value S_165 = Str("Round-end observation car");
static const Value S_166 = Str("Express coach");
static const Value S_167 = Str("UnitCab");
static const Value S_168 = Str("Driving car");
static const Value S_169 = Str("Bellows");
static const Value S_170 = Str("Automatic");
static const Value S_171 = Str("UnitTrailer");
static const Value S_172 = Str("Powered intermediate car");
static const Value S_173 = Str("Intermediate car");
static const Value S_174 = Str("MetroDoors");
static const Value S_175 = Str("Metro driving car");
static const Value S_176 = Str("Metro car");
static const Value S_177 = Str("High-speed power car");
static const Value S_178 = Str("High-speed trailer");
static const Value S_179 = Str("Four-wheel heritage tram");
static const Value S_180 = Str("BogieTram");
static const Value S_181 = Str("Streamlined tram");
static const Value S_182 = Str("Interwar bogie tram");
static const Value S_183 = Str("ArticulatedTram");
static const Value S_184 = Str("Tram cab section");
static const Value S_185 = Str("Suspended tram section");
static const Value S_186 = Str("Tram middle section");
static const Value S_187 = Str("TramLink");
static const Value S_188 = Str("ArticulatedJoint");
static const Value S_189 = Str("Railcar");
static const Value S_190 = Str("Diesel railcar");
static const Value S_191 = Str("Wedge");
static const Value S_192 = Str("Duckbill");
static const Value S_193 = Str("Nose");
static const Value S_194 = Str("Painted");
static const Value S_195 = Str("Genes");
static const Value S_196 = Str("AirSprungHighSpeed");
static const Value S_197 = Str("CoilSprungExpress");
static const Value S_198 = Str("Truck");
static const Value S_199 = Str("SixWheelHeavyweight");
static const Value S_200 = Str("SteamDesign");
static const Value S_201 = Str("FreightEra");
static const Value S_202 = Str("Y25Freight");
static const Value S_203 = Str("FreightTruck");
static const Value S_204 = Str("Wagon");
static const Value S_205 = Str("Heritage tram");
static const Value S_206 = Str("SingleTruckTram");
static const Value S_207 = Str("Interwar tram");
static const Value S_208 = Str("Streamlined");
static const Value S_209 = Str("Articulated tram");
static const Value S_210 = Str("Articulated");
static const Value S_211 = Str("Low-floor tram");
static const Value S_212 = Str("Regional driving car");
static const Value S_213 = Str("Regional trailer");
static const Value S_214 = Str("Bilevel driving car");
static const Value S_215 = Str("Bilevel trailer");
static const Value S_216 = Str("Gangway");
static const Value S_217 = Str("Fluted");
static const Value S_218 = Str("Post-war express coach");
static const Value S_219 = Str("Stainless streamliner coach");
static const Value S_220 = Str("Observation car");
static const Value S_221 = Str("Pre-war heavyweight coach");
static const Value S_222 = Str("Steam locomotive");
static const Value S_223 = Str("Steam");
static const Value S_224 = Str("Traffic");
static const Value S_225 = Str("Steam tender");
static const Value S_226 = Str("Tender");
static const Value S_227 = Str("Booster diesel");
static const Value S_228 = Str("Hood");
static const Value S_229 = Str("Post-war electric");
static const Value S_230 = Str("Electric");
static const Value S_231 = Str("Modern electric");
static const Value S_232 = Str("Boxcab electric");
static const Value S_233 = Str("Stainless streamlined electric");
static const Value S_234 = Str("TankCar");
static const Value S_235 = Str("OpenHopper");
static const Value S_236 = Str("ContainerFlat");
static const Value S_237 = Str("1905 to 1925");
static const Value S_238 = Str("HeritageTram");
static const Value S_239 = Str("1928 to 1939");
static const Value S_240 = Str("InterwarTram");
static const Value S_241 = Str("1946 to 1955");
static const Value S_242 = Str("StreamlinedTram");
static const Value S_243 = Str("1956 to 1985");
static const Value S_244 = Str("1998 to today");
static const Value S_245 = Str("LowFloorTram");
static const Value S_246 = Str("Metro unit");
static const Value S_247 = Str("1995 to today");
static const Value S_248 = Str("MetroCar");
static const Value S_249 = Str("Regional electric unit");
static const Value S_250 = Str("2000 to today");
static const Value S_251 = Str("RegionalCab");
static const Value S_252 = Str("RegionalTrailer");
static const Value S_253 = Str("Bilevel commuter unit");
static const Value S_254 = Str("BilevelCab");
static const Value S_255 = Str("BilevelTrailer");
static const Value S_256 = Str("High-speed set");
static const Value S_257 = Str("1990 to today");
static const Value S_258 = Str("HighSpeedPower");
static const Value S_259 = Str("HighSpeedTrailer");
static const Value S_260 = Str("Modern electric freight");
static const Value S_261 = Str("ModernElectric");
static const Value S_262 = Str("Post-war electric express");
static const Value S_263 = Str("1950 to 1975");
static const Value S_264 = Str("PostWarElectric");
static const Value S_265 = Str("ExpressCoach");
static const Value S_266 = Str("Streamlined diesel express");
static const Value S_267 = Str("1946 to 1960");
static const Value S_268 = Str("CabUnitDiesel");
static const Value S_269 = Str("BoosterDiesel");
static const Value S_270 = Str("StreamlinedCoach");
static const Value S_271 = Str("ObservationCar");
static const Value S_272 = Str("Hood-unit freight");
static const Value S_273 = Str("1955 to 1985");
static const Value S_274 = Str("HoodDiesel");
static const Value S_275 = Str("1948 to 1970");
static const Value S_276 = Str("Steam express");
static const Value S_277 = Str("1920 to 1939");
static const Value S_278 = Str("SteamLocomotive");
static const Value S_279 = Str("SteamTender");
static const Value S_280 = Str("HeavyweightCoach");
static const Value S_281 = Str("Steam freight");
static const Value S_282 = Str("1915 to 1950");
static const Value S_283 = Str("Interurban multiple unit");
static const Value S_284 = Str("1928 to 1950");
static const Value S_285 = Str("Push-pull regional");
static const Value S_286 = Str("Bilevel push-pull");
static const Value S_287 = Str("Container express");
static const Value S_288 = Str("Unit tank train");
static const Value S_289 = Str("1960 to 1990");
static const Value S_290 = Str("Post-war electric freight");
static const Value S_291 = Str("1950 to 1980");
static const Value S_292 = Str("Diesel-hauled express");
static const Value S_293 = Str("1950 to 1968");
static const Value S_294 = Str("Stainless electric streamliner");
static const Value S_295 = Str("1948 to 1965");
static const Value S_296 = Str("StainlessElectric");
static const Value S_297 = Str("Branch-line local");
static const Value S_298 = Str("1955 to 1975");
static const Value S_299 = Str("Boxcab electric express");
static const Value S_300 = Str("1924 to 1940");
static const Value S_301 = Str("BoxcabElectric");
static const Value S_302 = Str("Double-headed steam express");
static const Value S_303 = Str("1925 to 1945");
static const Value S_304 = Str("Coal drag");
static const Value S_305 = Str("Mixed train");
static const Value S_306 = Str("1910 to 1945");
static const Value S_307 = Str("Pristine");
static const Value S_308 = Str("OnTrack");
static const Value S_309 = Str("Weathered");
static const Value S_310 = Str("Abandoned");
static const Value S_311 = Str("Derailed");
static const Value S_312 = Str("Tilted");
static const Value S_313 = Str("Overturned");
static const Value S_314 = Str("Collided");
static const Value S_315 = Str("Jackknifed");
static const Value S_316 = Str("Torn open");
static const Value S_317 = Str("Burnt out");
static const Value S_318 = Str("Street");
static const Value S_319 = Str("Knuckle coupler");
static const Value S_320 = Str("Screw link with buffers");
static const Value S_321 = Str("Automatic pin-and-cone coupler");
static const Value S_322 = Str("Semi-permanent drawbar");
static const Value S_323 = Str("Trumpet tram coupler");
static const Value S_324 = Str("Articulated joint");
static const Value S_325 = Str("Shattered");
static const Value S_326 = Str("Cracked");
static const Value S_327 = Str("Whole");
static const Value S_328 = Str("Hull");
static const Value S_329 = Str("Fit");
static const Value S_330 = Str("Cables");
static const Value S_331 = Str("Seeded");
static const Value S_332 = Str("Cars");
static const Value S_333 = Str("Livery");
static const Value S_334 = Str("Design");
static const Value S_335 = Str("Damage");
static const Value S_336 = Str("|");
static const Value S_337 = Str("|Solid");
static const Value S_338 = Str("Car");
static const Value S_339 = Str("|Glass");
static const Value S_340 = Str("Gangway|");
static const Value S_341 = Str("  ");
static const Value S_342 = Str("Suspended");
static const Value S_343 = Str("ByDamage");
static const Value S_344 = Str("Stance");

//------------------------------------------------------------------------------------------------------------------------
//                                                      MODULE STATE
//------------------------------------------------------------------------------------------------------------------------

static Value g_Exports_;
static Value g_CrashFieldHeader;
static Value g_Metal;
static Value g_Matte;
static Value g_Finishes;
static Value g_PlaceAt;
static Value g_StackPlacement;
static Value g_SurfaceAccumulator;
static Value g_Crossing;
static Value g_TriangulateRings;
static Value g_RoundedPath;
static Value g_FilletOutline;
static Value g_Mirrored;
static Value g_BothSides;
static Value g_SideCasting;
static Value g_Strap;
static Value g_LeafSpring;
static Value g_CoilNest;
static Value g_Damper;
static Value g_BearingCap;
static Value g_JournalBox;
static Value g_rotateLid;
static Value g_BrakeBlocks;
static Value g_TractionMotors;
static Value g_Transom;
static Value g_AirSpring;
static Value g_SandPipes;
static Value g_ConstructWheelSet;
static Value g_ModernChassis;
static Value g_BogieDefinitions;
static Value g_ConstructEqualizer;
static Value g_ConstructBogie;
static Value g_ConstructUnderframe;
static Value g_ConstructSteps;
static Value g_Handrail;
static Value g_VerticalGrab;
static Value g_RivetRow;
static Value g_Lamp;
static Value g_SurfaceLamp;
static Value g_LouvreBank;
static Value g_Insulator;
static Value g_ConstructPantograph;
static Value g_ConstructTrolleyPole;
static Value g_RoofUnit;
static Value g_FanGrille;
static Value g_TorpedoVents;
static Value g_ConstructInterior;
static Value g_FillWindows;
static Value g_PassengerBody;
static Value g_FitCab;
static Value g_ScrambleSeed;
static Value g_HashLabel;
static Value g__SeedStream;
static Value g_SeedStream;
static Value g_LatticeHash;
static Value g_SmoothNoise3;
static Value g_ResolveVehicleNumber;
static Value g_ResolveSteamDesign;
static Value g_ConstructSpokedWheelSet;
static Value g_RodEye;
static Value g_ConstructDriverGear;
static Value g_ConstructSmallTruck;
static Value g_Heap;
static Value g_SteamLocomotive;
static Value g_SteamTender;
static Value g_WagonColours;
static Value g_ContainerColours;
static Value g_Coat;
static Value g_Ladder;
static Value g_CentreSill;
static Value g_HandBrake;
static Value g_WagonShell;
static Value g_Wagons;
static Value g_RoofFans;
static Value g_CabUnitDiesel;
static Value g_HoodDiesel;
static Value g_ElectricLocomotive;
static Value g_ColourFromHsl;
static Value g_Fraction;
static Value g_SeedPhase;
static Value g_Places;
static Value g_Endings;
static Value g_ConstructBaseLivery;
static Value g_VividSchemes;
static Value g_ConstructLivery;
static Value g_ConstructSection;
static Value g_ArcAtHeight;
static Value g_ArcAtRoofWidth;
static Value g_SampleSection;
static Value g_HalfWidthAt;
static Value g_NoseRows;
static Value g_BluntExponents;
static Value g_MonotoneRead;
static Value g_ConstructEndRows;
static Value g_SeatFabrics;
static Value g_ResolveSeat;
static Value g_PreWarGenes;
static Value g_PostWarGenes;
static Value g_ModernGenes;
static Value g_TramGenes;
static Value g_Wall;
static Value g_SideLettering;
static Value g_StandardOptions;
static Value g_RowOfRivets;
static Value g_PassengerCars;
static Value g_NoseChoices;
static Value g_Design;
static Value g_Regional;
static Value g_Bilevel;
static Value g_HighSpeed;
static Value g_Express;
static Value g_Streamliner;
static Value g_Heavyweight;
static Value g_Freight;
static Value g_Wagon;
static Value g_CarTypes;
static Value g_SteamCoupling;
static Value g_Repeat;
static Value g_MixedFreight;
static Value g_Consists;
static Value g_ResolveConsist;
static Value g_JackknifeAngle;
static Value g_LoadStepFractions;
static Value g__CrashFieldRepository;
static Value g_CrashFieldRepository;
static Value g_CubicWeights;
static Value g_SquareParameter;
static Value g_DamageBake;
static Value g_RuptureRaggedness;
static Value g_Strike;
static Value g_Crush;
static Value g_DamageDefinitions;
static Value g_GroundHeight;
static Value g_SettleSection;
static Value g_DescendRoll;
static Value g_SettleWreck;
static Value g_Hose;
static Value g_PlanPrism;
static Value g_CouplingDefinitions;
static Value g_ConstructCoupling;
static Value g_ConstructCouplingFixture;
static Value g_ConstructGangway;
static Value g_ApertureDistance;
static Value g_ReliefHeight;
static Value g_CollectLines;
static Value g_EdgeLines;
static Value g_ConstructHull;
static Value g_AtlasRows;
static Value g_AtlasColumns;
static Value g_ConstructLettering;
static Value g_BakeCar;
static Value g_HangLooseCables;
static Value g_ConstructTrain;
static Value g_ReadStrike;
static Value g_ReadShift;
static Value g_ResolveBand;
static Value g_StainSurface;
static Value g_ResizeConsist;
static Value g_FingerprintTrain;

//------------------------------------------------------------------------------------------------------------------------
//                                                  FUNCTION PROTOTYPES
//------------------------------------------------------------------------------------------------------------------------

static Value F_PlaceAt(const Value& This, Args A_);
static Value F_StackPlacement(const Value& This, Args A_);
static Value F_Crossing(const Value& This, Args A_);
static Value F_TriangulateRings(const Value& This, Args A_);
static Value F_RoundedPath(const Value& This, Args A_);
static Value F_FilletOutline(const Value& This, Args A_);
static Value F_BothSides(const Value& This, Args A_);
static Value F_SideCasting(const Value& This, Args A_);
static Value F_Strap(const Value& This, Args A_);
static Value F_LeafSpring(const Value& This, Args A_);
static Value F_CoilNest(const Value& This, Args A_);
static Value F_Damper(const Value& This, Args A_);
static Value F_BearingCap(const Value& This, Args A_);
static Value F_JournalBox(const Value& This, Args A_);
static Value F_rotateLid(const Value& This, Args A_);
static Value F_BrakeBlocks(const Value& This, Args A_);
static Value F_TractionMotors(const Value& This, Args A_);
static Value F_Transom(const Value& This, Args A_);
static Value F_AirSpring(const Value& This, Args A_);
static Value F_SandPipes(const Value& This, Args A_);
static Value F_ConstructWheelSet(const Value& This, Args A_);
static Value F_ConstructEqualizer(const Value& This, Args A_);
static Value F_ConstructBogie(const Value& This, Args A_);
static Value F_ConstructUnderframe(const Value& This, Args A_);
static Value F_ConstructSteps(const Value& This, Args A_);
static Value F_Handrail(const Value& This, Args A_);
static Value F_VerticalGrab(const Value& This, Args A_);
static Value F_RivetRow(const Value& This, Args A_);
static Value F_Lamp(const Value& This, Args A_);
static Value F_SurfaceLamp(const Value& This, Args A_);
static Value F_LouvreBank(const Value& This, Args A_);
static Value F_Insulator(const Value& This, Args A_);
static Value F_ConstructPantograph(const Value& This, Args A_);
static Value F_ConstructTrolleyPole(const Value& This, Args A_);
static Value F_RoofUnit(const Value& This, Args A_);
static Value F_FanGrille(const Value& This, Args A_);
static Value F_TorpedoVents(const Value& This, Args A_);
static Value F_ConstructInterior(const Value& This, Args A_);
static Value F_FillWindows(const Value& This, Args A_);
static Value F_PassengerBody(const Value& This, Args A_);
static Value F_FitCab(const Value& This, Args A_);
static Value F_ScrambleSeed(const Value& This, Args A_);
static Value F_HashLabel(const Value& This, Args A_);
static Value F_LatticeHash(const Value& This, Args A_);
static Value F_SmoothNoise3(const Value& This, Args A_);
static Value F_ResolveVehicleNumber(const Value& This, Args A_);
static Value F_ResolveSteamDesign(const Value& This, Args A_);
static Value F_ConstructSpokedWheelSet(const Value& This, Args A_);
static Value F_RodEye(const Value& This, Args A_);
static Value F_ConstructDriverGear(const Value& This, Args A_);
static Value F_ConstructSmallTruck(const Value& This, Args A_);
static Value F_Heap(const Value& This, Args A_);
static Value F_SteamLocomotive(const Value& This, Args A_);
static Value F_SteamTender(const Value& This, Args A_);
static Value F_Ladder(const Value& This, Args A_);
static Value F_CentreSill(const Value& This, Args A_);
static Value F_HandBrake(const Value& This, Args A_);
static Value F_WagonShell(const Value& This, Args A_);
static Value F_RoofFans(const Value& This, Args A_);
static Value F_CabUnitDiesel(const Value& This, Args A_);
static Value F_HoodDiesel(const Value& This, Args A_);
static Value F_ElectricLocomotive(const Value& This, Args A_);
static Value F_ColourFromHsl(const Value& This, Args A_);
static Value F_ConstructBaseLivery(const Value& This, Args A_);
static Value F_ConstructLivery(const Value& This, Args A_);
static Value F_ConstructSection(const Value& This, Args A_);
static Value F_ArcAtHeight(const Value& This, Args A_);
static Value F_ArcAtRoofWidth(const Value& This, Args A_);
static Value F_SampleSection(const Value& This, Args A_);
static Value F_HalfWidthAt(const Value& This, Args A_);
static Value F_MonotoneRead(const Value& This, Args A_);
static Value F_ConstructEndRows(const Value& This, Args A_);
static Value F_ResolveSeat(const Value& This, Args A_);
static Value F_PreWarGenes(const Value& This, Args A_);
static Value F_PostWarGenes(const Value& This, Args A_);
static Value F_ModernGenes(const Value& This, Args A_);
static Value F_TramGenes(const Value& This, Args A_);
static Value F_StandardOptions(const Value& This, Args A_);
static Value F_RowOfRivets(const Value& This, Args A_);
static Value F_Design(const Value& This, Args A_);
static Value F_SteamCoupling(const Value& This, Args A_);
static Value F_ResolveConsist(const Value& This, Args A_);
static Value F_CubicWeights(const Value& This, Args A_);
static Value F_SquareParameter(const Value& This, Args A_);
static Value F_RuptureRaggedness(const Value& This, Args A_);
static Value F_GroundHeight(const Value& This, Args A_);
static Value F_SettleSection(const Value& This, Args A_);
static Value F_DescendRoll(const Value& This, Args A_);
static Value F_SettleWreck(const Value& This, Args A_);
static Value F_Hose(const Value& This, Args A_);
static Value F_ConstructCoupling(const Value& This, Args A_);
static Value F_ConstructCouplingFixture(const Value& This, Args A_);
static Value F_ConstructGangway(const Value& This, Args A_);
static Value F_ApertureDistance(const Value& This, Args A_);
static Value F_ReliefHeight(const Value& This, Args A_);
static Value F_CollectLines(const Value& This, Args A_);
static Value F_EdgeLines(const Value& This, Args A_);
static Value F_ConstructHull(const Value& This, Args A_);
static Value F_ConstructLettering(const Value& This, Args A_);
static Value F_BakeCar(const Value& This, Args A_);
static Value F_HangLooseCables(const Value& This, Args A_);
static Value F_ConstructTrain(const Value& This, Args A_);
static Value F_ReadStrike(const Value& This, Args A_);
static Value F_ReadShift(const Value& This, Args A_);
static Value F_ResolveBand(const Value& This, Args A_);
static Value F_StainSurface(const Value& This, Args A_);
static Value F_ResizeConsist(const Value& This, Args A_);
static Value F_FingerprintTrain(const Value& This, Args A_);

//------------------------------------------------------------------------------------------------------------------------
//                                                  TRANSLATED FUNCTIONS
//------------------------------------------------------------------------------------------------------------------------

static Value F_PlaceAt(const Value& This, Args A_)
{
Value v_X = A_[0];
Value v_Y = A_[1];
Value v_Z = A_[2];
Value v_Yaw = A_[3];
if (IsUndef(v_Yaw)) v_Yaw = Value(0.0);
Value v_Pitch = A_[4];
if (IsUndef(v_Pitch)) v_Pitch = Value(0.0);
Value v_Roll = A_[5];
if (IsUndef(v_Roll)) v_Roll = Value(0.0);
Value v_MirrorZ = A_[6];
if (IsUndef(v_MirrorZ)) v_MirrorZ = Value(false);
Value v_Cy = Math_cos({v_Yaw});
Value v_Sy = Math_sin({v_Yaw});
Value v_Cp = Math_cos({v_Pitch});
Value v_Sp = Math_sin({v_Pitch});
Value v_Cr = Math_cos({v_Roll});
Value v_Sr = Math_sin({v_Roll});
Value v_M = (Truthy(v_MirrorZ) ? Value(Neg(Value(1.0))) : Value(Value(1.0)));
return Float64Array_of({Mul(v_Cy, v_Cp), v_Sp, Mul(Neg(v_Sy), v_Cp), Add(Mul(Mul(Neg(v_Cy), v_Sp), v_Cr), Mul(v_Sy, v_Sr)), Mul(v_Cp, v_Cr), Add(Mul(Mul(v_Sy, v_Sp), v_Cr), Mul(v_Cy, v_Sr)), Mul((Add(Mul(Mul(v_Cy, v_Sp), v_Sr), Mul(v_Sy, v_Cr))), v_M), Mul(Mul(Neg(v_Cp), v_Sr), v_M), Mul((Add(Mul(Mul(Neg(v_Sy), v_Sp), v_Sr), Mul(v_Cy, v_Cr))), v_M), v_X, v_Y, v_Z});
return Value();
}

static Value F_StackPlacement(const Value& This, Args A_)
{
Value v_A = A_[0];
Value v_B = A_[1];
Value v_Out = NewTyped(TypedKind::Float64, {Value(12.0)});
{
Value v_C = Value(0.0);
for (; Lt(v_C, Value(4.0)); PostAdd(v_C, 1.0)) {
{
{
Value v_R = Value(0.0);
for (; Lt(v_R, Value(3.0)); PostAdd(v_R, 1.0)) {
{
SetIndex(P3{v_Out, Add(Mul(v_C, Value(3.0)), v_R), Add(Add(Add(Mul(GetIndex(v_A, v_R), GetIndex(v_B, Mul(v_C, Value(3.0)))), Mul(GetIndex(v_A, Add(Value(3.0), v_R)), GetIndex(v_B, Add(Mul(v_C, Value(3.0)), Value(1.0))))), Mul(GetIndex(v_A, Add(Value(6.0), v_R)), GetIndex(v_B, Add(Mul(v_C, Value(3.0)), Value(2.0))))), ((SEq(v_C, Value(3.0)) ? Value(GetIndex(v_A, Add(Value(9.0), v_R))) : Value(Value(0.0)))))});
}
}
}
}
}
}
return v_Out;
return Value();
}

static Value F_Crossing(const Value& This, Args A_)
{
Value v_A = A_[0];
Value v_B = A_[1];
Value v_C = A_[2];
Value v_D = A_[3];
Value v_Side = MakeFn([=](const Value& Self_, Args A_) mutable -> Value {
Value v_P = A_[0];
Value v_Q = A_[1];
Value v_R = A_[2];
return Sub(Mul((Sub(GetIndex(v_Q, Value(0.0)), GetIndex(v_P, Value(0.0)))), (Sub(GetIndex(v_R, Value(1.0)), GetIndex(v_P, Value(1.0))))), Mul((Sub(GetIndex(v_Q, Value(1.0)), GetIndex(v_P, Value(1.0)))), (Sub(GetIndex(v_R, Value(0.0)), GetIndex(v_P, Value(0.0))))));
return Value();
});
return ([&]() -> Value { Value l_ = Value(Lt(P2{Mul(P2{Call(v_Side, Value(), {v_A, v_B, v_C}), Call(v_Side, Value(), {v_A, v_B, v_D})}), Neg(Value(1e-14))})); if (!Truthy(l_)) return l_; return Value(Lt(P2{Mul(P2{Call(v_Side, Value(), {v_C, v_D, v_A}), Call(v_Side, Value(), {v_C, v_D, v_B})}), Neg(Value(1e-14))})); }());
return Value();
}

static Value F_TriangulateRings(const Value& This, Args A_)
{
Value v_Rings = A_[0];
Value v_Points = CallMethod(v_Rings, K_flat, Args());
Box v_Offset = NewBox(Get(GetIndex(v_Rings, Value(0.0)), K_length));
Value v_Outline = CallMethod(GetIndex(v_Rings, Value(0.0)), K_map, {MakeFn([=](const Value& Self_, Args A_) mutable -> Value {
Value v__ = A_[0];
Value v_I = A_[1];
return v_I;
return Value();
})});
{
Value v_H = Value(1.0);
for (; Lt(v_H, Get(v_Rings, K_length)); PostAdd(v_H, 1.0)) {
{
Value v_Hole = CallMethod(GetIndex(v_Rings, v_H), K_map, {MakeFn([=](const Value& Self_, Args A_) mutable -> Value {
Value v__ = A_[0];
Value v_I = A_[1];
return Add(v_I, (*v_Offset));
return Value();
})});
((*v_Offset) = Add(P2{(*v_Offset), Get(v_Hole, K_length)}));
Value v_Shortest = Value(std::numeric_limits<double>::infinity());
Value v_Seam = MakeArray({Value(0.0), Value(0.0)});
{
Value v_I = Value(0.0);
for (; Lt(v_I, Get(v_Outline, K_length)); PostAdd(v_I, 1.0)) {
{
{
Value v_J = Value(0.0);
for (; Lt(v_J, Get(v_Hole, K_length)); PostAdd(v_J, 1.0)) {
{
Value v_A = GetIndex(v_Points, GetIndex(v_Outline, v_I));
Value v_B = GetIndex(v_Points, GetIndex(v_Hole, v_J));
Value v_Reach = Math_hypot({Sub(GetIndex(v_A, Value(0.0)), GetIndex(v_B, Value(0.0))), Sub(GetIndex(v_A, Value(1.0)), GetIndex(v_B, Value(1.0)))});
if (Ge(v_Reach, v_Shortest)) {
continue;
}
Value v_Blocked = CallMethod(MethodCall{MakeArray(SpreadList({{v_Outline, false}, {CallMethod(MethodCall{CallMethod(v_Rings, K_slice, {Value(1.0)}), K_map, {MakeFn([=](const Value& Self_, Args A_) mutable -> Value {
Value v_Ring = A_[0];
Value v_R = A_[1];
return CallMethod(v_Ring, K_map, {MakeFn([=](const Value& Self_, Args A_) mutable -> Value {
Value v__ = A_[0];
Value v_K = A_[1];
return Add(P2{v_K, CallMethod(MethodCall{CallMethod(v_Rings, K_slice, {Value(0.0), Add(v_R, Value(1.0))}), K_reduce, {MakeFn([=](const Value& Self_, Args A_) mutable -> Value {
Value v_S = A_[0];
Value v_Q = A_[1];
return Add(v_S, Get(v_Q, K_length));
return Value();
}), Value(0.0)}})});
return Value();
})});
return Value();
})}}), true}})), K_some, {MakeFn([=](const Value& Self_, Args A_) mutable -> Value {
Value v_Loop = A_[0];
return CallMethod(v_Loop, K_some, {MakeFn([=](const Value& Self_, Args A_) mutable -> Value {
Value v_P = A_[0];
Value v_K = A_[1];
return F_Crossing(Value(), {v_A, v_B, GetIndex(v_Points, v_P), GetIndex(v_Points, GetIndex(v_Loop, Mod((Add(v_K, Value(1.0))), Get(v_Loop, K_length))))});
return Value();
})});
return Value();
})}});
if (Truthy(v_Blocked)) {
continue;
}
(v_Shortest = v_Reach);
(v_Seam = MakeArray({v_I, v_J}));
}
}
}
}
}
}
(v_Outline = MakeArray(SpreadList({{CallMethod(v_Outline, K_slice, {Value(0.0), Add(GetIndex(v_Seam, Value(0.0)), Value(1.0))}), true}, {CallMethod(v_Hole, K_slice, {GetIndex(v_Seam, Value(1.0))}), true}, {CallMethod(v_Hole, K_slice, {Value(0.0), Add(GetIndex(v_Seam, Value(1.0)), Value(1.0))}), true}, {CallMethod(v_Outline, K_slice, {GetIndex(v_Seam, Value(0.0))}), true}})));
}
}
}
Value v_Triangles = MakeArray(Args());
Value v_Turn = MakeFn([=](const Value& Self_, Args A_) mutable -> Value {
Value v_A = A_[0];
Value v_B = A_[1];
Value v_C = A_[2];
return Sub(Mul((Sub(GetIndex(GetIndex(v_Points, v_B), Value(0.0)), GetIndex(GetIndex(v_Points, v_A), Value(0.0)))), (Sub(GetIndex(GetIndex(v_Points, v_C), Value(1.0)), GetIndex(GetIndex(v_Points, v_A), Value(1.0))))), Mul((Sub(GetIndex(GetIndex(v_Points, v_B), Value(1.0)), GetIndex(GetIndex(v_Points, v_A), Value(1.0)))), (Sub(GetIndex(GetIndex(v_Points, v_C), Value(0.0)), GetIndex(GetIndex(v_Points, v_A), Value(0.0))))));
return Value();
});
Value v_Guard = Mul(Get(v_Outline, K_length), Get(v_Outline, K_length));
Value v_Cursor = Value(0.0);
while ((Gt(Get(v_Outline, K_length), Value(3.0)) && Gt(P2{PostAdd(v_Guard, -1.0), Value(0.0)}))) {
{
Value v_N = Get(v_Outline, K_length);
Value v_A = GetIndex(v_Outline, Mod((Sub(Add(v_Cursor, v_N), Value(1.0))), v_N));
Value v_B = GetIndex(v_Outline, Mod(v_Cursor, v_N));
Value v_C = GetIndex(v_Outline, Mod((Add(v_Cursor, Value(1.0))), v_N));
Value v_Ear = Value(Gt(P2{Call(v_Turn, Value(), {v_A, v_B, v_C}), Value(1e-12)}));
if (Truthy(v_Ear)) {
{
{
Value t14_ = Iter(v_Outline);
for (size_t t15_ = 0u; t15_ < Length(t14_); ++t15_) {
Value v_P = ElementAt(t14_, t15_);
{
if (((SEq(v_P, v_A) || SEq(v_P, v_B)) || SEq(v_P, v_C))) {
continue;
}
Value v_Q = GetIndex(v_Points, v_P);
Value v_Touching = CallMethod(MakeArray({v_A, v_B, v_C}), K_some, {MakeFn([=](const Value& Self_, Args A_) mutable -> Value {
Value v_K = A_[0];
return ([&]() -> Value { Value l_ = Value(Lt(P2{Math_abs({Sub(GetIndex(GetIndex(v_Points, v_K), Value(0.0)), GetIndex(v_Q, Value(0.0)))}), Value(1e-9)})); if (!Truthy(l_)) return l_; return Value(Lt(P2{Math_abs({Sub(GetIndex(GetIndex(v_Points, v_K), Value(1.0)), GetIndex(v_Q, Value(1.0)))}), Value(1e-9)})); }());
return Value();
})});
if ((((!Truthy(v_Touching) && Ge(P2{Call(v_Turn, Value(), {v_A, v_B, v_P}), Value(0.0)})) && Ge(P2{Call(v_Turn, Value(), {v_B, v_C, v_P}), Value(0.0)})) && Ge(P2{Call(v_Turn, Value(), {v_C, v_A, v_P}), Value(0.0)}))) {
{
(v_Ear = Value(false));
break;
}
}
}
}
}
}
}
if ((Truthy(v_Ear) || Le(P2{Math_abs({Call(v_Turn, Value(), {v_A, v_B, v_C})}), Value(1e-12)}))) {
{
if (Truthy(v_Ear)) {
CallMethod(v_Triangles, K_push, {v_A, v_B, v_C});
}
CallMethod(v_Outline, K_splice, {Mod(v_Cursor, v_N), Value(1.0)});
(v_Cursor = Mod(v_Cursor, v_N));
}
} else {
(v_Cursor = Mod((Add(v_Cursor, Value(1.0))), v_N));
}
}
}
if (SEq(Get(v_Outline, K_length), Value(3.0))) {
CallMethod(v_Triangles, K_push, {GetIndex(v_Outline, Value(0.0)), GetIndex(v_Outline, Value(1.0)), GetIndex(v_Outline, Value(2.0))});
}
return MakeObject({{K_Points, v_Points}, {K_Triangles, v_Triangles}});
return Value();
}

static Value F_RoundedPath(const Value& This, Args A_)
{
Value v_Corners = A_[0];
Value v_Radius = A_[1];
Value v_Steps = A_[2];
if (IsUndef(v_Steps)) v_Steps = Value(5.0);
Value v_Out = MakeArray({GetIndex(v_Corners, Value(0.0))});
{
Value v_I = Value(1.0);
for (; Lt(v_I, Sub(Get(v_Corners, K_length), Value(1.0))); PostAdd(v_I, 1.0)) {
{
Value t16_ = MakeArray({GetIndex(v_Corners, Sub(v_I, Value(1.0))), GetIndex(v_Corners, v_I), GetIndex(v_Corners, Add(v_I, Value(1.0)))});
Value v_A = GetIndex(t16_, Value(0.0));
Value v_B = GetIndex(t16_, Value(1.0));
Value v_C = GetIndex(t16_, Value(2.0));
Value v_La = Math_hypot({Sub(GetIndex(v_A, Value(0.0)), GetIndex(v_B, Value(0.0))), Sub(GetIndex(v_A, Value(1.0)), GetIndex(v_B, Value(1.0))), Sub(GetIndex(v_A, Value(2.0)), GetIndex(v_B, Value(2.0)))});
Value v_Lc = Math_hypot({Sub(GetIndex(v_C, Value(0.0)), GetIndex(v_B, Value(0.0))), Sub(GetIndex(v_C, Value(1.0)), GetIndex(v_B, Value(1.0))), Sub(GetIndex(v_C, Value(2.0)), GetIndex(v_B, Value(2.0)))});
Value v_R = Math_min({v_Radius, Mul(v_La, Value(0.48)), Mul(v_Lc, Value(0.48))});
{
Value v_S = Value(0.0);
for (; Le(v_S, v_Steps); PostAdd(v_S, 1.0)) {
{
Value v_T = Div(v_S, v_Steps);
Value v_P = CallMethod(MakeArray({Value(0.0), Value(1.0), Value(2.0)}), K_map, {MakeFn([=](const Value& Self_, Args A_) mutable -> Value {
Value v_K = A_[0];
Value v_Enter = Add(GetIndex(v_B, v_K), Mul(Div((Sub(GetIndex(v_A, v_K), GetIndex(v_B, v_K))), v_La), v_R));
Value v_Leave = Add(GetIndex(v_B, v_K), Mul(Div((Sub(GetIndex(v_C, v_K), GetIndex(v_B, v_K))), v_Lc), v_R));
return Add(Add(Mul(Mul((Sub(Value(1.0), v_T)), (Sub(Value(1.0), v_T))), v_Enter), Mul(Mul(Mul(Value(2.0), v_T), (Sub(Value(1.0), v_T))), GetIndex(v_B, v_K))), Mul(Mul(v_T, v_T), v_Leave));
return Value();
})});
CallMethod(v_Out, K_push, {MakeArray({GetIndex(v_P, Value(0.0)), GetIndex(v_P, Value(1.0)), GetIndex(v_P, Value(2.0))})});
}
}
}
}
}
}
CallMethod(v_Out, K_push, {GetIndex(v_Corners, Sub(Get(v_Corners, K_length), Value(1.0)))});
return v_Out;
return Value();
}

static Value F_FilletOutline(const Value& This, Args A_)
{
Value v_Corners = A_[0];
Value v_Steps = A_[1];
if (IsUndef(v_Steps)) v_Steps = Value(4.0);
Value v_Out = MakeArray(Args());
Value v_Count = Get(v_Corners, K_length);
{
Value v_I = Value(0.0);
for (; Lt(v_I, v_Count); PostAdd(v_I, 1.0)) {
{
Value t17_ = MakeArray({GetIndex(v_Corners, Mod((Sub(Add(v_I, v_Count), Value(1.0))), v_Count)), GetIndex(v_Corners, v_I), GetIndex(v_Corners, Mod((Add(v_I, Value(1.0))), v_Count))});
Value v_A = GetIndex(t17_, Value(0.0));
Value v_B = GetIndex(t17_, Value(1.0));
Value v_C = GetIndex(t17_, Value(2.0));
Value v_Radius = ([&]() -> Value { Value l_ = GetIndex(v_B, Value(2.0)); if (!IsNullish(l_)) return l_; return Value(0.0); }());
if (!Truthy(v_Radius)) {
{
CallMethod(v_Out, K_push, {MakeArray({GetIndex(v_B, Value(0.0)), GetIndex(v_B, Value(1.0))})});
continue;
}
}
Value v_La = Math_hypot({Sub(GetIndex(v_A, Value(0.0)), GetIndex(v_B, Value(0.0))), Sub(GetIndex(v_A, Value(1.0)), GetIndex(v_B, Value(1.0)))});
Value v_Lc = Math_hypot({Sub(GetIndex(v_C, Value(0.0)), GetIndex(v_B, Value(0.0))), Sub(GetIndex(v_C, Value(1.0)), GetIndex(v_B, Value(1.0)))});
Value v_R = Math_min({v_Radius, Mul(v_La, Value(0.48)), Mul(v_Lc, Value(0.48))});
{
Value v_S = Value(0.0);
for (; Le(v_S, v_Steps); PostAdd(v_S, 1.0)) {
{
Value v_T = Div(v_S, v_Steps);
Value v_Q = CallMethod(MakeArray({Value(0.0), Value(1.0)}), K_map, {MakeFn([=](const Value& Self_, Args A_) mutable -> Value {
Value v_K = A_[0];
return Add(Add(Mul(Pow((Sub(Value(1.0), v_T)), Value(2.0)), (Add(GetIndex(v_B, v_K), Mul(Div((Sub(GetIndex(v_A, v_K), GetIndex(v_B, v_K))), v_La), v_R)))), Mul(Mul(Mul(Value(2.0), v_T), (Sub(Value(1.0), v_T))), GetIndex(v_B, v_K))), Mul(Mul(v_T, v_T), (Add(GetIndex(v_B, v_K), Mul(Div((Sub(GetIndex(v_C, v_K), GetIndex(v_B, v_K))), v_Lc), v_R)))));
return Value();
})});
CallMethod(v_Out, K_push, {MakeArray({GetIndex(v_Q, Value(0.0)), GetIndex(v_Q, Value(1.0))})});
}
}
}
}
}
}
return v_Out;
return Value();
}

static Value F_BothSides(const Value& This, Args A_)
{
Value v_Body = A_[0];
Call(v_Body, Value(), {Value(1.0)});
Call(v_Body, Value(), {Neg(Value(1.0))});
return Value();
}

static Value F_SideCasting(const Value& This, Args A_)
{
Value v_A = A_[0];
Value v_Outline = A_[1];
Value v_Holes = A_[2];
Value v_Z = A_[3];
Value v_Thickness = A_[4];
Value v_Paint = A_[5];
Value v_Bevel = A_[6];
if (IsUndef(v_Bevel)) v_Bevel = Value(0.016);
Set(v_A, K_Finish, v_Paint);
F_BothSides(Value(), {MakeFn([=](const Value& Self_, Args A_) mutable -> Value {
Value v_Side = A_[0];
return CallMethod(v_A, K_Prism, {F_FilletOutline(Value(), {v_Outline, Value(4.0)}), CallMethod(v_Holes, K_map, {MakeFn([=](const Value& Self_, Args A_) mutable -> Value {
Value v_Hole = A_[0];
return F_FilletOutline(Value(), {v_Hole, Value(3.0)});
return Value();
})}), Mul(v_Side, (Sub(v_Z, Div(v_Thickness, Value(2.0))))), Mul(v_Side, (Add(v_Z, Div(v_Thickness, Value(2.0))))), v_Bevel});
return Value();
})});
return Value();
}

static Value F_Strap(const Value& This, Args A_)
{
Value v_A = A_[0];
Value v_Path = A_[1];
Value v_Thickness = A_[2];
Value v_Z = A_[3];
Value v_Width = A_[4];
Value v_Bevel = A_[5];
if (IsUndef(v_Bevel)) v_Bevel = Value(0.006);
Value v_Upper = MakeArray(Args());
Value v_Lower = MakeArray(Args());
CallMethod(v_Path, K_forEach, {MakeFn([=](const Value& Self_, Args A_) mutable -> Value {
Value v_P = A_[0];
Value v_I = A_[1];
Value v_Q = GetIndex(P2{v_Path, Math_max({Value(0.0), Sub(v_I, Value(1.0))})});
Value v_R = GetIndex(P2{v_Path, Math_min({Sub(Get(v_Path, K_length), Value(1.0)), Add(v_I, Value(1.0))})});
Value v_L = ([&]() -> Value { Value l_ = Math_hypot({Sub(GetIndex(v_R, Value(0.0)), GetIndex(v_Q, Value(0.0))), Sub(GetIndex(v_R, Value(1.0)), GetIndex(v_Q, Value(1.0)))}); if (Truthy(l_)) return l_; return Value(1.0); }());
Value v_N = MakeArray({Div(Neg((Sub(GetIndex(v_R, Value(1.0)), GetIndex(v_Q, Value(1.0))))), v_L), Div((Sub(GetIndex(v_R, Value(0.0)), GetIndex(v_Q, Value(0.0)))), v_L)});
CallMethod(v_Upper, K_push, {MakeArray({Add(GetIndex(v_P, Value(0.0)), Div(Mul(GetIndex(v_N, Value(0.0)), v_Thickness), Value(2.0))), Add(GetIndex(v_P, Value(1.0)), Div(Mul(GetIndex(v_N, Value(1.0)), v_Thickness), Value(2.0)))})});
CallMethod(v_Lower, K_push, {MakeArray({Sub(GetIndex(v_P, Value(0.0)), Div(Mul(GetIndex(v_N, Value(0.0)), v_Thickness), Value(2.0))), Sub(GetIndex(v_P, Value(1.0)), Div(Mul(GetIndex(v_N, Value(1.0)), v_Thickness), Value(2.0)))})});
return Value();
})});
CallMethod(v_A, K_Prism, {MakeArray(SpreadList({{v_Upper, true}, {CallMethod(v_Lower, K_reverse, Args()), true}})), MakeArray(Args()), Sub(v_Z, Div(v_Width, Value(2.0))), Add(v_Z, Div(v_Width, Value(2.0))), Math_min({v_Bevel, Mul(v_Thickness, Value(0.3))})});
return Value();
}

static Value F_LeafSpring(const Value& This, Args A_)
{
Value v_A = A_[0];
Value v_X = A_[1];
Value v_Y = A_[2];
Value v_Z = A_[3];
Value v_Span = A_[4];
Value v_Camber = A_[5];
Value v_Leaves = A_[6];
Value v_Width = A_[7];
Set(v_A, K_Finish, Get(g_Finishes, K_DarkSteel));
{
Value v_L = Value(0.0);
for (; Lt(v_L, v_Leaves); PostAdd(v_L, 1.0)) {
{
Value v_Half = Mul(Div(v_Span, Value(2.0)), (Sub(Value(1.0), Mul(Div(v_L, v_Leaves), Value(0.78)))));
Value v_Path = MakeArray(Args());
{
Value v_I = Value(0.0);
for (; Le(v_I, Value(10.0)); PostAdd(v_I, 1.0)) {
{
Value v_T = Sub(Mul(Div(v_I, Value(10.0)), Value(2.0)), Value(1.0));
CallMethod(v_Path, K_push, {MakeArray({Add(v_X, Mul(v_T, v_Half)), Add(Sub(v_Y, Mul(v_L, Value(0.0145))), Mul(v_Camber, Pow((Div(Mul(v_T, v_Half), (Div(v_Span, Value(2.0))))), Value(2.0))))})});
}
}
}
F_Strap(Value(), {v_A, v_Path, Value(0.0125), v_Z, v_Width, Value(0.003)});
}
}
}
CallMethod(v_A, K_Box, {v_X, Sub(v_Y, Mul(v_Leaves, Value(0.0072))), v_Z, Value(0.085), Add(Mul(v_Leaves, Value(0.0145)), Value(0.03)), Add(v_Width, Value(0.02))});
return Value();
}

static Value F_CoilNest(const Value& This, Args A_)
{
Value v_A = A_[0];
Value v_X = A_[1];
Value v_Y = A_[2];
Value v_Z = A_[3];
Value v_Radius = A_[4];
Value v_Height = A_[5];
Value v_Paint = A_[6];
if (IsUndef(v_Paint)) v_Paint = Get(g_Finishes, K_DarkSteel);
Set(v_A, K_Finish, v_Paint);
CallMethod(v_A, K_Spring, {v_X, v_Y, v_Z, v_Radius, Mul(v_Radius, Value(0.19)), v_Height, Value(4.4)});
CallMethod(v_A, K_Spring, {v_X, Add(v_Y, Value(0.004)), v_Z, Mul(v_Radius, Value(0.56)), Mul(v_Radius, Value(0.12)), Sub(v_Height, Value(0.008)), Value(6.0)});
Set(v_A, K_Finish, Get(g_Finishes, K_CastSteel));
CallMethod(v_A, K_Lathe, {MakeArray({MakeArray({Value(0.0), Value(0.0)}), MakeArray({Mul(v_Radius, Value(1.25)), Value(0.0)}), MakeArray({Mul(v_Radius, Value(1.25)), Value(0.018)}), MakeArray({Value(0.0), Value(0.018)})}), Value(18.0), S_10, v_X, Sub(v_Y, Value(0.018)), v_Z});
CallMethod(v_A, K_Lathe, {MakeArray({MakeArray({Value(0.0), Value(0.0)}), MakeArray({Mul(v_Radius, Value(1.25)), Value(0.0)}), MakeArray({Mul(v_Radius, Value(1.25)), Value(0.018)}), MakeArray({Value(0.0), Value(0.018)})}), Value(18.0), S_10, v_X, Add(v_Y, v_Height), v_Z});
return Value();
}

static Value F_Damper(const Value& This, Args A_)
{
Value v_A = A_[0];
Value v_P = A_[1];
Value v_Q = A_[2];
Value v_Radius = A_[3];
Value v_Mid = CallMethod(MakeArray({Value(0.0), Value(1.0), Value(2.0)}), K_map, {MakeFn([=](const Value& Self_, Args A_) mutable -> Value {
Value v_K = A_[0];
return Add(GetIndex(v_P, v_K), Mul((Sub(GetIndex(v_Q, v_K), GetIndex(v_P, v_K))), Value(0.56)));
return Value();
})});
Set(v_A, K_Finish, Get(g_Finishes, K_BlackEnamel));
CallMethod(v_A, K_Cylinder, {v_P, v_Mid, v_Radius, Value(14.0)});
Set(v_A, K_Finish, Get(g_Finishes, K_Chrome));
CallMethod(v_A, K_Cylinder, {v_Mid, v_Q, Mul(v_Radius, Value(0.55)), Value(10.0)});
Set(v_A, K_Finish, Get(g_Finishes, K_CastSteel));
CallMethod(v_A, K_Box, {GetIndex(v_P, Value(0.0)), GetIndex(v_P, Value(1.0)), GetIndex(v_P, Value(2.0)), Mul(v_Radius, Value(2.6)), Mul(v_Radius, Value(2.6)), Mul(v_Radius, Value(2.0))});
CallMethod(v_A, K_Box, {GetIndex(v_Q, Value(0.0)), GetIndex(v_Q, Value(1.0)), GetIndex(v_Q, Value(2.0)), Mul(v_Radius, Value(2.6)), Mul(v_Radius, Value(2.6)), Mul(v_Radius, Value(2.0))});
return Value();
}

static Value F_BearingCap(const Value& This, Args A_)
{
Value v_A = A_[0];
Value v_X = A_[1];
Value v_Y = A_[2];
Value v_Z = A_[3];
Value v_Side = A_[4];
Value v_Radius = A_[5];
Value v_Paint = A_[6];
Set(v_A, K_Finish, v_Paint);
Value v_S = v_Side;
CallMethod(v_A, K_Lathe, {MakeArray({MakeArray({v_Radius, Value(0.0)}), MakeArray({v_Radius, Mul(Value(0.1), v_S)}), MakeArray({Mul(v_Radius, Value(0.86)), Mul(Value(0.13), v_S)}), MakeArray({Mul(v_Radius, Value(0.5)), Mul(Value(0.14), v_S)}), MakeArray({Value(0.0), Mul(Value(0.145), v_S)})}), Value(22.0), S_11, v_X, v_Y, v_Z});
Set(v_A, K_Finish, Get(g_Finishes, K_Galvanised));
{
Value v_K = Value(0.0);
for (; Lt(v_K, Value(6.0)); PostAdd(v_K, 1.0)) {
CallMethod(v_A, K_Dome, {Add(P2{v_X, Mul(P2{Mul(P2{Math_cos({Mul(v_K, Value(1.047))}), v_Radius}), Value(0.66)})}), Add(P2{v_Y, Mul(P2{Mul(P2{Math_sin({Mul(v_K, Value(1.047))}), v_Radius}), Value(0.66)})}), Add(v_Z, Mul(Value(0.133), v_S)), Value(0.014), Value(0.014), Value(0.0), Value(0.0), v_S, Value(6.0), Value(1.0)});
}
}
return Value();
}

static Value F_JournalBox(const Value& This, Args A_)
{
Value v_A = A_[0];
Value v_X = A_[1];
Value v_Y = A_[2];
Value v_Z = A_[3];
Value v_Side = A_[4];
Set(v_A, K_Finish, Get(g_Finishes, K_CastSteel));
CallMethod(v_A, K_Box, {v_X, v_Y, v_Z, Value(0.27), Value(0.29), Value(0.24), Value(0.035)});
CallMethod(v_A, K_Within, {F_rotateLid(Value(), {v_X, v_Y, v_Z, v_Side}), MakeFn([=](const Value& Self_, Args A_) mutable -> Value {
CallMethod(v_A, K_Box, {Value(0.0), Value(0.0), Value(0.0), Value(0.23), Value(0.21), Value(0.022), Value(0.009)});
CallMethod(v_A, K_Cylinder, {MakeArray({Neg(Value(0.12)), Value(0.11), Value(0.0)}), MakeArray({Value(0.12), Value(0.11), Value(0.0)}), Value(0.016), Value(8.0)});
return Value();
})});
return Value();
}

static Value F_rotateLid(const Value& This, Args A_)
{
Value v_X = A_[0];
Value v_Y = A_[1];
Value v_Z = A_[2];
Value v_Side = A_[3];
Value v_C = Math_cos({Value(0.22)});
Value v_S = Mul(P2{Math_sin({Value(0.22)}), v_Side});
return Float64Array_of({Value(1.0), Value(0.0), Value(0.0), Value(0.0), v_C, Neg(v_S), Value(0.0), v_S, v_C, v_X, Sub(v_Y, Value(0.01)), Add(v_Z, Mul(v_Side, Value(0.135)))});
return Value();
}

static Value F_BrakeBlocks(const Value& This, Args A_)
{
Value v_A = A_[0];
Value v_D = A_[1];
Value v_Hangers = A_[2];
if (IsUndef(v_Hangers)) v_Hangers = Value(true);
{
Value t19_ = Iter(Get(v_D, K_Axles));
for (size_t t20_ = 0u; t20_ < Length(t19_); ++t20_) {
Value v_X = ElementAt(t19_, t20_);
{
F_BothSides(Value(), {MakeFn([=](const Value& Self_, Args A_) mutable -> Value {
Value v_Side = A_[0];
{
Value t21_ = Iter(MakeArray({Neg(Value(1.0)), Value(1.0)}));
for (size_t t22_ = 0u; t22_ < Length(t21_); ++t22_) {
Value v_Lead = ElementAt(t21_, t22_);
{
Set(v_A, K_Finish, Get(g_Finishes, K_CastSteel));
Value v_Path = MakeArray(Args());
{
Value v_I = Value(0.0);
for (; Le(v_I, Value(6.0)); PostAdd(v_I, 1.0)) {
{
Value v_T = Add(Neg(Value(0.42)), Mul(Div(v_I, Value(6.0)), Value(0.84)));
CallMethod(v_Path, K_push, {MakeArray({Add(P2{v_X, Mul(P2{Mul(P2{v_Lead, Math_cos({v_T})}), (Add(Get(v_D, K_Radius), Value(0.038)))})}), Add(P2{Sub(Get(v_D, K_Radius), Value(0.04)), Mul(P2{Math_sin({v_T}), (Add(Get(v_D, K_Radius), Value(0.038)))})})})});
}
}
}
F_Strap(Value(), {v_A, v_Path, Value(0.055), Mul(v_Side, Value(0.765)), Value(0.09), Value(0.008)});
if (Truthy(v_Hangers)) {
CallMethod(v_A, K_Cylinder, {MakeArray({Add(v_X, Mul(v_Lead, (Add(Get(v_D, K_Radius), Value(0.07))))), Get(v_D, K_Radius), Mul(v_Side, Value(0.765))}), MakeArray({Add(v_X, Mul(v_Lead, (Add(Get(v_D, K_Radius), Value(0.05))))), Add(Get(v_D, K_Radius), Value(0.3)), Mul(v_Side, Value(0.765))}), Value(0.017), Value(8.0)});
}
}
}
}
return Value();
})});
Set(v_A, K_Finish, Get(g_Finishes, K_DarkSteel));
{
Value t23_ = Iter(MakeArray({Neg(Value(1.0)), Value(1.0)}));
for (size_t t24_ = 0u; t24_ < Length(t23_); ++t24_) {
Value v_Lead = ElementAt(t23_, t24_);
CallMethod(v_A, K_Cylinder, {MakeArray({Add(v_X, Mul(v_Lead, (Add(Get(v_D, K_Radius), Value(0.075))))), Sub(Get(v_D, K_Radius), Value(0.05)), Neg(Value(0.77))}), MakeArray({Add(v_X, Mul(v_Lead, (Add(Get(v_D, K_Radius), Value(0.075))))), Sub(Get(v_D, K_Radius), Value(0.05)), Value(0.77)}), Value(0.024), Value(8.0)});
}
}
}
}
}
return Value();
}

static Value F_TractionMotors(const Value& This, Args A_)
{
Value v_A = A_[0];
Value v_D = A_[1];
{
Value t25_ = Iter(Get(v_D, K_Axles));
for (size_t t26_ = 0u; t26_ < Length(t25_); ++t26_) {
Value v_X = ElementAt(t25_, t26_);
{
Value v_Lead = (Gt(v_X, Value(0.0)) ? Value(Neg(Value(1.0))) : Value(Value(1.0)));
Set(v_A, K_Finish, Get(g_Finishes, K_DarkSteel));
CallMethod(v_A, K_Lathe, {MakeArray({MakeArray({Value(0.0), Neg(Value(0.36))}), MakeArray({Value(0.2), Neg(Value(0.36))}), MakeArray({Value(0.235), Neg(Value(0.32))}), MakeArray({Value(0.235), Value(0.24)}), MakeArray({Value(0.2), Value(0.28)}), MakeArray({Value(0.0), Value(0.28)})}), Value(20.0), S_11, Add(v_X, Mul(v_Lead, (Add(Get(v_D, K_Radius), Value(0.1))))), Add(Get(v_D, K_Radius), Value(0.03)), Neg(Value(0.04))});
CallMethod(v_A, K_Box, {Add(v_X, Mul(v_Lead, Value(0.16))), Get(v_D, K_Radius), Value(0.42), Value(0.56), Value(0.36), Value(0.13), Value(0.05)});
}
}
}
return Value();
}

static Value F_Transom(const Value& This, Args A_)
{
Value v_A = A_[0];
Value v_Y = A_[1];
Value v_HalfZ = A_[2];
Value v_Width = A_[3];
Value v_Depth = A_[4];
Value v_Paint = A_[5];
Set(v_A, K_Finish, v_Paint);
CallMethod(v_A, K_Box, {Value(0.0), v_Y, Value(0.0), v_Width, v_Depth, Mul(v_HalfZ, Value(2.0)), Value(0.03)});
Set(v_A, K_Finish, Get(g_Finishes, K_CastSteel));
CallMethod(v_A, K_Lathe, {MakeArray({MakeArray({Value(0.0), Value(0.0)}), MakeArray({Value(0.24), Value(0.0)}), MakeArray({Value(0.24), Value(0.05)}), MakeArray({Value(0.19), Value(0.06)}), MakeArray({Value(0.19), Value(0.12)}), MakeArray({Value(0.0), Value(0.12)})}), Value(24.0), S_10, Value(0.0), Sub(Add(v_Y, Div(v_Depth, Value(2.0))), Value(0.01)), Value(0.0)});
return Value();
}

static Value F_AirSpring(const Value& This, Args A_)
{
Value v_A = A_[0];
Value v_X = A_[1];
Value v_Y = A_[2];
Value v_Z = A_[3];
Value v_Radius = A_[4];
Set(v_A, K_Finish, Get(g_Finishes, K_Rubber));
CallMethod(v_A, K_Lathe, {MakeArray({MakeArray({Value(0.0), Value(0.0)}), MakeArray({Mul(v_Radius, Value(0.75)), Value(0.0)}), MakeArray({Mul(v_Radius, Value(0.9)), Value(0.02)}), MakeArray({v_Radius, Value(0.07)}), MakeArray({Mul(v_Radius, Value(0.97)), Value(0.12)}), MakeArray({Mul(v_Radius, Value(0.8)), Value(0.15)}), MakeArray({Value(0.0), Value(0.15)})}), Value(28.0), S_10, v_X, v_Y, v_Z});
Set(v_A, K_Finish, Get(g_Finishes, K_Galvanised));
CallMethod(v_A, K_Lathe, {MakeArray({MakeArray({Value(0.0), Value(0.0)}), MakeArray({Mul(v_Radius, Value(0.86)), Value(0.0)}), MakeArray({Mul(v_Radius, Value(0.86)), Value(0.018)}), MakeArray({Value(0.0), Value(0.018)})}), Value(28.0), S_10, v_X, Add(v_Y, Value(0.15)), v_Z});
Set(v_A, K_Finish, Get(g_Finishes, K_CastSteel));
CallMethod(v_A, K_Lathe, {MakeArray({MakeArray({Value(0.0), Value(0.0)}), MakeArray({Mul(v_Radius, Value(0.7)), Value(0.0)}), MakeArray({Mul(v_Radius, Value(0.62)), Neg(Value(0.05))}), MakeArray({Value(0.0), Neg(Value(0.05))})}), Value(24.0), S_10, v_X, v_Y, v_Z});
return Value();
}

static Value F_SandPipes(const Value& This, Args A_)
{
Value v_A = A_[0];
Value v_D = A_[1];
Set(v_A, K_Finish, Get(g_Finishes, K_DarkSteel));
Value v_Reach = Add(P2{Add(P2{Math_max(SpreadList({{Get(v_D, K_Axles), true}})), Get(v_D, K_Radius)}), Value(0.1)});
F_BothSides(Value(), {MakeFn([=](const Value& Self_, Args A_) mutable -> Value {
Value v_Side = A_[0];
{
Value t27_ = Iter(MakeArray({Neg(Value(1.0)), Value(1.0)}));
for (size_t t28_ = 0u; t28_ < Length(t27_); ++t28_) {
Value v_Lead = ElementAt(t27_, t28_);
CallMethod(v_A, K_Tube, {MakeArray({MakeArray({Mul(v_Lead, (Add(v_Reach, Value(0.02)))), Value(0.62), Mul(v_Side, Value(0.74))}), MakeArray({Mul(v_Lead, (Add(v_Reach, Value(0.03)))), Value(0.34), Mul(v_Side, Value(0.74))}), MakeArray({Mul(v_Lead, (Sub(v_Reach, Value(0.1)))), Value(0.09), Mul(v_Side, Value(0.735))})}), Value(0.019), Value(8.0)});
}
}
return Value();
})});
return Value();
}

static Value F_ConstructWheelSet(const Value& This, Args A_)
{
Value v_D = A_[0];
Value v_Reach = A_[1];
Value v_A = New(g_SurfaceAccumulator, Args());
Value v_R = Get(v_D, K_Radius);
Set(v_A, K_Finish, Get(g_Finishes, K_DarkSteel));
CallMethod(v_A, K_Lathe, {MakeArray({MakeArray({Value(0.0), Neg(v_Reach)}), MakeArray({Value(0.062), Neg(v_Reach)}), MakeArray({Value(0.066), Neg(Value(0.86))}), MakeArray({Value(0.088), Neg(Value(0.84))}), MakeArray({Value(0.088), Neg(Value(0.62))}), MakeArray({Value(0.077), Neg(Value(0.58))}), MakeArray({Value(0.077), Value(0.58)}), MakeArray({Value(0.088), Value(0.62)}), MakeArray({Value(0.088), Value(0.84)}), MakeArray({Value(0.066), Value(0.86)}), MakeArray({Value(0.062), v_Reach}), MakeArray({Value(0.0), v_Reach})}), Value(18.0), S_11, Value(0.0), Value(0.0), Value(0.0)});
F_BothSides(Value(), {MakeFn([=](const Value& Self_, Args A_) mutable -> Value {
Value v_S = A_[0];
Set(v_A, K_Finish, Get(g_Finishes, K_WheelTread));
CallMethod(v_A, K_Lathe, {CallMethod(MakeArray({MakeArray({Sub(v_R, Value(0.03)), Value(0.676)}), MakeArray({Add(v_R, Value(0.018)), Value(0.682)}), MakeArray({Add(v_R, Value(0.029)), Value(0.692)}), MakeArray({Add(v_R, Value(0.024)), Value(0.704)}), MakeArray({Add(v_R, Value(0.004)), Value(0.714)}), MakeArray({v_R, Value(0.726)}), MakeArray({Sub(v_R, Value(0.003)), Value(0.8)}), MakeArray({Sub(v_R, Value(0.012)), Value(0.812)})}), K_map, {MakeFn([=](const Value& Self_, Args A_) mutable -> Value {
Value t29_ = A_[0];
Value v_P = GetIndex(t29_, Value(0.0));
Value v_Q = GetIndex(t29_, Value(1.0));
return MakeArray({v_P, Mul(v_Q, v_S)});
return Value();
})}), Value(56.0), S_11, Value(0.0), Value(0.0), Value(0.0)});
Set(v_A, K_Finish, Get(g_Finishes, K_WheelBody));
if (SEq(Get(v_D, K_WheelStyle), S_12)) {
{
Value v_Hub = Math_min({Value(0.13), Mul(v_R, Value(0.34))});
CallMethod(v_A, K_Lathe, {CallMethod(MakeArray({MakeArray({Sub(v_R, Value(0.012)), Value(0.812)}), MakeArray({Sub(v_R, Value(0.062)), Value(0.812)}), MakeArray({Sub(v_R, Value(0.075)), Value(0.792)}), MakeArray({Mul(v_R, Value(0.68)), Value(0.772)}), MakeArray({Add(v_Hub, Value(0.05)), Value(0.786)}), MakeArray({v_Hub, Value(0.81)}), MakeArray({v_Hub, Value(0.838)}), MakeArray({Sub(v_Hub, Value(0.02)), Value(0.842)}), MakeArray({Value(0.05), Value(0.842)})}), K_map, {MakeFn([=](const Value& Self_, Args A_) mutable -> Value {
Value t30_ = A_[0];
Value v_P = GetIndex(t30_, Value(0.0));
Value v_Q = GetIndex(t30_, Value(1.0));
return MakeArray({v_P, Mul(v_Q, v_S)});
return Value();
})}), Value(44.0), S_11, Value(0.0), Value(0.0), Value(0.0)});
CallMethod(v_A, K_Lathe, {CallMethod(MakeArray({MakeArray({Sub(v_R, Value(0.03)), Value(0.676)}), MakeArray({Sub(v_R, Value(0.075)), Value(0.68)}), MakeArray({Mul(v_R, Value(0.68)), Value(0.742)}), MakeArray({Add(v_Hub, Value(0.04)), Value(0.75)}), MakeArray({v_Hub, Value(0.72)}), MakeArray({v_Hub, Value(0.66)}), MakeArray({Value(0.07), Value(0.66)})}), K_map, {MakeFn([=](const Value& Self_, Args A_) mutable -> Value {
Value t31_ = A_[0];
Value v_P = GetIndex(t31_, Value(0.0));
Value v_Q = GetIndex(t31_, Value(1.0));
return MakeArray({v_P, Mul(v_Q, v_S)});
return Value();
})}), Value(44.0), S_11, Value(0.0), Value(0.0), Value(0.0)});
}
} else {
{
CallMethod(v_A, K_Lathe, {CallMethod(MakeArray({MakeArray({Sub(v_R, Value(0.012)), Value(0.812)}), MakeArray({Sub(v_R, Value(0.07)), Value(0.812)}), MakeArray({Sub(v_R, Value(0.078)), Value(0.8)}), MakeArray({Sub(v_R, Value(0.078)), Value(0.69)}), MakeArray({Sub(v_R, Value(0.07)), Value(0.676)}), MakeArray({Sub(v_R, Value(0.03)), Value(0.676)})}), K_map, {MakeFn([=](const Value& Self_, Args A_) mutable -> Value {
Value t32_ = A_[0];
Value v_P = GetIndex(t32_, Value(0.0));
Value v_Q = GetIndex(t32_, Value(1.0));
return MakeArray({v_P, Mul(v_Q, v_S)});
return Value();
})}), Value(48.0), S_11, Value(0.0), Value(0.0), Value(0.0)});
CallMethod(v_A, K_Lathe, {CallMethod(MakeArray({MakeArray({Value(0.06), Value(0.66)}), MakeArray({Value(0.12), Value(0.66)}), MakeArray({Value(0.125), Value(0.67)}), MakeArray({Value(0.125), Value(0.835)}), MakeArray({Value(0.11), Value(0.845)}), MakeArray({Value(0.05), Value(0.845)})}), K_map, {MakeFn([=](const Value& Self_, Args A_) mutable -> Value {
Value t33_ = A_[0];
Value v_P = GetIndex(t33_, Value(0.0));
Value v_Q = GetIndex(t33_, Value(1.0));
return MakeArray({v_P, Mul(v_Q, v_S)});
return Value();
})}), Value(22.0), S_11, Value(0.0), Value(0.0), Value(0.0)});
{
Value v_K = Value(0.0);
for (; Lt(v_K, Value(10.0)); PostAdd(v_K, 1.0)) {
{
Value v_T = Mul(Mul(Div(v_K, Value(10.0)), Value(3.141592653589793)), Value(2.0));
CallMethod(v_A, K_Cylinder, {MakeArray({Mul(P2{Math_cos({v_T}), Value(0.11)}), Mul(P2{Math_sin({v_T}), Value(0.11)}), Mul(Value(0.75), v_S)}), MakeArray({Mul(P2{Math_cos({v_T}), (Sub(v_R, Value(0.074)))}), Mul(P2{Math_sin({v_T}), (Sub(v_R, Value(0.074)))}), Mul(Value(0.746), v_S)}), Value(0.021), Value(9.0)});
}
}
}
}
}
if (Truthy(Get(v_D, K_Discs))) {
{
Set(v_A, K_Finish, Get(g_Finishes, K_WheelTread));
CallMethod(v_A, K_Lathe, {CallMethod(MakeArray({MakeArray({Value(0.12), Value(0.27)}), MakeArray({Value(0.3), Value(0.27)}), MakeArray({Value(0.3), Value(0.292)}), MakeArray({Value(0.13), Value(0.292)})}), K_map, {MakeFn([=](const Value& Self_, Args A_) mutable -> Value {
Value t34_ = A_[0];
Value v_P = GetIndex(t34_, Value(0.0));
Value v_Q = GetIndex(t34_, Value(1.0));
return MakeArray({Math_min({v_P, Sub(v_R, Value(0.09))}), Mul(v_Q, v_S)});
return Value();
})}), Value(36.0), S_11, Value(0.0), Value(0.0), Value(0.0)});
CallMethod(v_A, K_Lathe, {CallMethod(MakeArray({MakeArray({Value(0.13), Value(0.315)}), MakeArray({Value(0.3), Value(0.315)}), MakeArray({Value(0.3), Value(0.337)}), MakeArray({Value(0.12), Value(0.337)})}), K_map, {MakeFn([=](const Value& Self_, Args A_) mutable -> Value {
Value t35_ = A_[0];
Value v_P = GetIndex(t35_, Value(0.0));
Value v_Q = GetIndex(t35_, Value(1.0));
return MakeArray({Math_min({v_P, Sub(v_R, Value(0.09))}), Mul(v_Q, v_S)});
return Value();
})}), Value(36.0), S_11, Value(0.0), Value(0.0), Value(0.0)});
}
}
return Value();
})});
return CallMethod(v_A, K_Finalize, Args());
return Value();
}

static Value F_ConstructEqualizer(const Value& This, Args A_)
{
Value v_A = A_[0];
Value v_D = A_[1];
Value v_End = GetIndex(Get(v_D, K_Axles), Sub(Get(Get(v_D, K_Axles), K_length), Value(1.0)));
Value v_Outline = MakeArray({MakeArray({Sub(Neg(v_End), Value(0.62)), Value(0.68), Value(0.04)}), MakeArray({Sub(Neg(v_End), Value(0.62)), Value(0.82), Value(0.05)}), MakeArray({Add(v_End, Value(0.62)), Value(0.82), Value(0.05)}), MakeArray({Add(v_End, Value(0.62)), Value(0.68), Value(0.04)})});
{
Value t78_ = Iter(CallMethod(MakeArray(SpreadList({{Get(v_D, K_Axles), true}})), K_reverse, Args()));
for (size_t t79_ = 0u; t79_ < Length(t78_); ++t79_) {
Value v_X = ElementAt(t78_, t79_);
CallMethod(v_Outline, K_push, {MakeArray({Add(v_X, Value(0.27)), Value(0.67), Value(0.04)}), MakeArray({Add(v_X, Value(0.22)), Value(0.3), Value(0.02)}), MakeArray({Add(v_X, Value(0.15)), Value(0.3), Value(0.02)}), MakeArray({Add(v_X, Value(0.145)), Value(0.62), Value(0.03)}), MakeArray({Sub(v_X, Value(0.145)), Value(0.62), Value(0.03)}), MakeArray({Sub(v_X, Value(0.15)), Value(0.3), Value(0.02)}), MakeArray({Sub(v_X, Value(0.22)), Value(0.3), Value(0.02)}), MakeArray({Sub(v_X, Value(0.27)), Value(0.67), Value(0.04)})});
}
}
F_SideCasting(Value(), {v_A, v_Outline, MakeArray(Args()), Value(1.02), Value(0.1), Get(g_Finishes, K_CastSteel), Value(0.014)});
F_BothSides(Value(), {MakeFn([=](const Value& Self_, Args A_) mutable -> Value {
Value v_Side = A_[0];
Value v_Z = Mul(v_Side, Value(1.02));
{
Value t80_ = Iter(Get(v_D, K_Axles));
for (size_t t81_ = 0u; t81_ < Length(t80_); ++t81_) {
Value v_X = ElementAt(t80_, t81_);
F_JournalBox(Value(), {v_A, v_X, Get(v_D, K_Radius), v_Z, v_Side});
}
}
{
Value v_I = Value(0.0);
for (; Lt(v_I, Sub(Get(Get(v_D, K_Axles), K_length), Value(1.0))); PostAdd(v_I, 1.0)) {
{
Value v_Xa = GetIndex(Get(v_D, K_Axles), v_I);
Value v_Xb = GetIndex(Get(v_D, K_Axles), Add(v_I, Value(1.0)));
Set(v_A, K_Finish, Get(g_Finishes, K_CastSteel));
{
Value t82_ = Iter(MakeArray({Neg(Value(0.085)), Value(0.085)}));
for (size_t t83_ = 0u; t83_ < Length(t82_); ++t83_) {
Value v_Off = ElementAt(t82_, t83_);
F_Strap(Value(), {v_A, MakeArray({MakeArray({v_Xa, Value(0.66)}), MakeArray({Add(v_Xa, Value(0.16)), Value(0.62)}), MakeArray({Add(v_Xa, Value(0.34)), Value(0.36)}), MakeArray({Sub(v_Xb, Value(0.34)), Value(0.36)}), MakeArray({Sub(v_Xb, Value(0.16)), Value(0.62)}), MakeArray({v_Xb, Value(0.66)})}), Value(0.075), Add(v_Z, v_Off), Value(0.034)});
}
}
Value v_Mid = Div((Add(v_Xa, v_Xb)), Value(2.0));
Value v_Spread = (SEq(Get(Get(v_D, K_Axles), K_length), Value(3.0)) ? Value(Value(0.2)) : Value(Value(0.42)));
{
Value t84_ = Iter(MakeArray({Sub(v_Mid, v_Spread), Add(v_Mid, v_Spread)}));
for (size_t t85_ = 0u; t85_ < Length(t84_); ++t85_) {
Value v_X = ElementAt(t84_, t85_);
F_CoilNest(Value(), {v_A, v_X, Value(0.42), v_Z, Value(0.09), Value(0.24)});
}
}
if (SEq(Get(Get(v_D, K_Axles), K_length), Value(2.0))) {
{
F_LeafSpring(Value(), {v_A, Value(0.0), Value(0.44), Mul(v_Side, Value(1.13)), Value(0.86), Value(0.07), Value(6.0), Value(0.09)});
Set(v_A, K_Finish, Get(g_Finishes, K_CastSteel));
CallMethod(v_A, K_Box, {Value(0.0), Value(0.86), Mul(v_Side, Value(1.13)), Value(0.34), Value(0.09), Value(0.12), Value(0.02)});
}
}
}
}
}
return Value();
})});
Set(v_A, K_Finish, Get(g_Finishes, K_CastSteel));
{
Value t86_ = Iter(MakeArray({Sub(Neg(v_End), Value(0.58)), Add(v_End, Value(0.58))}));
for (size_t t87_ = 0u; t87_ < Length(t86_); ++t87_) {
Value v_X = ElementAt(t86_, t87_);
CallMethod(v_A, K_Box, {v_X, Value(0.75), Value(0.0), Value(0.09), Value(0.12), Value(2.1)});
}
}
F_Transom(Value(), {v_A, Value(0.76), Value(1.12), Value(0.42), Value(0.16), Get(g_Finishes, K_CastSteel)});
F_BrakeBlocks(Value(), {v_A, v_D});
return Value();
}

static Value F_ConstructBogie(const Value& This, Args A_)
{
Value v_Name = A_[0];
Value v_Rust = A_[1];
Value v_Soot = A_[2];
Value v_D = GetIndex(g_BogieDefinitions, v_Name);
Value v_A = New(g_SurfaceAccumulator, Args());
Set(v_A, K_Rust, v_Rust);
Set(v_A, K_Soot, v_Soot);
CallMethod(v_D, K_Construct, {v_A, v_D});
Value v_Reach = (SEq(v_Name, S_28) ? Value(Value(0.86)) : Value((SEq(v_Name, S_29) ? Value(Value(0.98)) : Value(Value(1.06)))));
Value v_WheelSet = F_ConstructWheelSet(Value(), {v_D, v_Reach});
{
Value v_I = Value(0.0);
for (; Lt(v_I, Get(Get(v_WheelSet, K_Damage), K_length)); (v_I = Add(P2{v_I, Value(4.0)}))) {
{
SetIndex(P3{Get(v_WheelSet, K_Damage), Add(v_I, Value(1.0)), Mul(v_Soot, Value(255.0))});
SetIndex(P3{Get(v_WheelSet, K_Damage), Add(v_I, Value(2.0)), Mul(v_Rust, Value(255.0))});
}
}
}
return MakeObject({{K_Name, v_Name}, {K_Chassis, CallMethod(v_A, K_Finalize, Args())}, {K_WheelSet, v_WheelSet}, {K_AxlePositions, Get(v_D, K_Axles)}, {K_WheelRadius, Get(v_D, K_Radius)}});
return Value();
}

static Value F_ConstructUnderframe(const Value& This, Args A_)
{
Value v_A = A_[0];
Value v_S = A_[1];
Value v_Stream = A_[2];
Value t88_ = v_S;
Value v_L = Get(t88_, K_Length);
Value v_W = Get(t88_, K_HalfWidth);
Value v_Y = Get(t88_, K_SillY);
Set(v_A, K_Finish, Get(g_Finishes, K_Underbody));
{
Value t89_ = Iter(MakeArray({Neg(Value(1.0)), Value(1.0)}));
for (size_t t90_ = 0u; t90_ < Length(t89_); ++t90_) {
Value v_Side = ElementAt(t89_, t90_);
{
CallMethod(v_A, K_Box, {Value(0.0), Sub(v_Y, Value(0.09)), Mul(v_Side, (Sub(v_W, Value(0.16)))), Sub(v_L, Value(0.3)), Value(0.19), Value(0.035)});
{
Value t91_ = Iter(MakeArray({Neg(Value(0.18)), Value(0.0)}));
for (size_t t92_ = 0u; t92_ < Length(t91_); ++t92_) {
Value v_Lip = ElementAt(t91_, t92_);
CallMethod(v_A, K_Box, {Value(0.0), Add(v_Y, v_Lip), Mul(v_Side, (Sub(v_W, Value(0.19)))), Sub(v_L, Value(0.3)), Value(0.016), Value(0.085), Value(0.004)});
}
}
CallMethod(v_A, K_Box, {Value(0.0), Sub(v_Y, Value(0.1)), Mul(v_Side, Value(0.2)), Sub(v_L, Value(0.2)), Value(0.26), Value(0.03)});
}
}
}
{
Value v_X = Add(Div(Neg(v_L), Value(2.0)), Value(0.6));
for (; Lt(v_X, Sub(Div(v_L, Value(2.0)), Value(0.4))); (v_X = Add(P2{v_X, Value(1.15)}))) {
CallMethod(v_A, K_Box, {v_X, Sub(v_Y, Value(0.07)), Value(0.0), Value(0.07), Value(0.14), Sub(Mul(v_W, Value(2.0)), Value(0.34)), Value(0.006)});
}
}
Set(v_A, K_Finish, Get(g_Finishes, K_Cable));
{
Value t93_ = Iter(MakeArray({Neg(Value(0.42)), Neg(Value(0.46)), Value(0.44)}));
for (size_t t94_ = 0u; t94_ < Length(t93_); ++t94_) {
Value v_Z = ElementAt(t93_, t94_);
CallMethod(v_A, K_Cylinder, {MakeArray({Add(Div(Neg(v_L), Value(2.0)), Value(0.5)), Sub(v_Y, Value(0.17)), v_Z}), MakeArray({Sub(Div(v_L, Value(2.0)), Value(0.5)), Sub(v_Y, Value(0.17)), v_Z}), Value(0.017), Value(7.0)});
}
}
{
Value t95_ = Iter(Get(v_S, K_ClearSpans));
for (size_t t96_ = 0u; t96_ < Length(t95_); ++t96_) {
Value t97_ = ElementAt(t95_, t96_);
Value v_Low = GetIndex(t97_, Value(0.0));
Value v_High = GetIndex(t97_, Value(1.0));
{
Value v_Cursor = Add(v_Low, Value(0.25));
Value v_Guard = Value(0.0);
while ((Lt(v_Cursor, Sub(v_High, Value(0.7))) && Lt(P2{PostAdd(v_Guard, 1.0), Value(24.0)}))) {
{
Value v_Span = Math_min({Sub(Sub(v_High, v_Cursor), Value(0.1)), CallMethod(v_Stream, K_Range, {Value(0.7), (SEq(Get(v_S, K_Era), S_30) ? Value(Value(2.3)) : Value(Value(1.5)))})});
Value v_Side = (Truthy(CallMethod(v_Stream, K_Chance, {Value(0.5)})) ? Value(Value(1.0)) : Value(Neg(Value(1.0))));
Value v_Mid = Add(v_Cursor, Div(v_Span, Value(2.0)));
Value v_Choice = CallMethod(v_Stream, K_Next, Args());
Value v_Drop = (SEq(Get(v_S, K_Era), S_30) ? Value(Value(0.5)) : Value(Value(0.42)));
if ((SEq(Get(v_S, K_Era), S_30) || Lt(v_Choice, Value(0.42)))) {
{
{
Value t98_ = Iter((SEq(Get(v_S, K_Era), S_30) ? Value(MakeArray({Neg(Value(1.0)), Value(1.0)})) : Value(MakeArray({v_Side}))));
for (size_t t99_ = 0u; t99_ < Length(t98_); ++t99_) {
Value v_Flank = ElementAt(t98_, t99_);
{
Value v_Deep = Mul(P2{v_Drop, CallMethod(v_Stream, K_Range, {Value(0.75), Value(1.0)})});
Value v_Z = Mul(v_Flank, (Sub(v_W, Value(0.5))));
Set(v_A, K_Finish, (SEq(Get(v_S, K_Era), S_30) ? Value(Get(g_Finishes, K_TruckPaint)) : Value(Get(g_Finishes, K_Underbody))));
CallMethod(v_A, K_Box, {v_Mid, Sub(Sub(v_Y, Value(0.2)), Div(v_Deep, Value(2.0))), v_Z, Sub(v_Span, Value(0.08)), v_Deep, Value(0.7), Value(0.022)});
Value v_Panels = Math_max({Value(1.0), Math_round({Div(v_Span, Value(0.62))})});
{
Value v_K = Value(0.0);
for (; Lt(v_K, v_Panels); PostAdd(v_K, 1.0)) {
{
Value v_Px = Add(Add(Sub(v_Mid, Div(v_Span, Value(2.0))), Value(0.04)), Div(Mul((Sub(v_Span, Value(0.08))), (Add(v_K, Value(0.5)))), v_Panels));
Value v_Pw = Sub(Div((Sub(v_Span, Value(0.08))), v_Panels), Value(0.05));
Set(v_A, K_Finish, (SEq(Get(v_S, K_Era), S_30) ? Value(Get(g_Finishes, K_TruckPaint)) : Value(Get(g_Finishes, K_Underbody))));
CallMethod(v_A, K_Box, {v_Px, Sub(Sub(v_Y, Value(0.2)), Div(v_Deep, Value(2.0))), Add(v_Z, Mul(v_Flank, Value(0.355))), v_Pw, Sub(v_Deep, Value(0.08)), Value(0.02), Value(0.006)});
Set(v_A, K_Finish, Get(g_Finishes, K_DarkSteel));
{
Value t100_ = Iter(MakeArray({Neg(Value(0.36)), Value(0.36)}));
for (size_t t101_ = 0u; t101_ < Length(t100_); ++t101_) {
Value v_E = ElementAt(t100_, t101_);
CallMethod(v_A, K_Box, {Add(v_Px, Mul(v_E, v_Pw)), Sub(v_Y, Value(0.22)), Add(v_Z, Mul(v_Flank, Value(0.368))), Value(0.035), Value(0.07), Value(0.02), Value(0.005)});
}
}
if (Truthy(CallMethod(v_Stream, K_Chance, {Value(0.4)}))) {
{
Value v_F = Value(0.0);
for (; Lt(v_F, Value(7.0)); PostAdd(v_F, 1.0)) {
CallMethod(v_A, K_Box, {v_Px, Sub(Sub(Sub(v_Y, Value(0.24)), Mul(v_Deep, Value(0.12))), Mul(v_F, Value(0.036))), Add(v_Z, Mul(v_Flank, Value(0.37))), Mul(v_Pw, Value(0.72)), Value(0.012), Value(0.018), Value(0.003)});
}
}
}
}
}
}
}
}
}
}
} else {
if (Lt(v_Choice, Value(0.72))) {
{
Set(v_A, K_Finish, Get(g_Finishes, K_Underbody));
Value v_R = CallMethod(v_Stream, K_Range, {Value(0.16), Value(0.23)});
Value v_Z = Mul(P2{v_Side, CallMethod(v_Stream, K_Range, {Value(0.5), Value(0.82)})});
CallMethod(v_A, K_Lathe, {MakeArray({MakeArray({Value(0.0), Value(0.0)}), MakeArray({Mul(v_R, Value(0.6)), Value(0.02)}), MakeArray({Mul(v_R, Value(0.92)), Value(0.07)}), MakeArray({v_R, Value(0.13)}), MakeArray({v_R, Sub(v_Span, Value(0.23))}), MakeArray({Mul(v_R, Value(0.92)), Sub(v_Span, Value(0.17))}), MakeArray({Mul(v_R, Value(0.6)), Sub(v_Span, Value(0.12))}), MakeArray({Value(0.0), Sub(v_Span, Value(0.1))})}), Value(24.0), S_9, v_Cursor, Sub(Sub(v_Y, Value(0.24)), v_R), v_Z});
Set(v_A, K_Finish, Get(g_Finishes, K_DarkSteel));
{
Value t102_ = Iter(MakeArray({Value(0.25), Value(0.75)}));
for (size_t t103_ = 0u; t103_ < Length(t102_); ++t103_) {
Value v_E = ElementAt(t102_, t103_);
CallMethod(v_A, K_Lathe, {MakeArray({MakeArray({Add(v_R, Value(0.006)), Value(0.0)}), MakeArray({Add(v_R, Value(0.006)), Value(0.05)})}), Value(24.0), S_9, Sub(Add(v_Cursor, Mul(v_Span, v_E)), Value(0.05)), Sub(Sub(v_Y, Value(0.24)), v_R), v_Z});
}
}
CallMethod(v_A, K_Tube, {F_RoundedPath(Value(), {MakeArray({MakeArray({Add(v_Cursor, Value(0.02)), Sub(Sub(v_Y, Value(0.24)), v_R), v_Z}), MakeArray({Sub(v_Cursor, Value(0.08)), Sub(Sub(v_Y, Value(0.24)), v_R), v_Z}), MakeArray({Sub(v_Cursor, Value(0.08)), Sub(v_Y, Value(0.17)), Mul(v_Z, Value(0.7))})}), Value(0.05)}), Value(0.014), Value(7.0)});
}
} else {
{
Set(v_A, K_Finish, Get(g_Finishes, K_CastSteel));
CallMethod(v_A, K_Lathe, {MakeArray({MakeArray({Value(0.0), Value(0.0)}), MakeArray({Value(0.14), Value(0.0)}), MakeArray({Value(0.16), Value(0.03)}), MakeArray({Value(0.16), Value(0.34)}), MakeArray({Value(0.09), Value(0.38)}), MakeArray({Value(0.05), Value(0.6)}), MakeArray({Value(0.0), Value(0.6)})}), Value(20.0), S_9, v_Cursor, Sub(v_Y, Value(0.38)), Mul(v_Side, Value(0.45))});
CallMethod(v_A, K_Cylinder, {MakeArray({Add(v_Cursor, Value(0.6)), Sub(v_Y, Value(0.38)), Mul(v_Side, Value(0.45))}), MakeArray({Math_min({v_High, Add(v_Cursor, Value(1.7))}), Sub(v_Y, Value(0.42)), Mul(v_Side, Value(0.2))}), Value(0.018), Value(8.0)});
CallMethod(v_A, K_Prism, {F_FilletOutline(Value(), {MakeArray({MakeArray({Add(v_Cursor, Value(0.55)), Sub(v_Y, Value(0.62)), Value(0.02)}), MakeArray({Add(v_Cursor, Value(0.62)), Sub(v_Y, Value(0.62)), Value(0.02)}), MakeArray({Add(v_Cursor, Value(0.64)), Sub(v_Y, Value(0.14)), Value(0.02)}), MakeArray({Add(v_Cursor, Value(0.56)), Sub(v_Y, Value(0.14)), Value(0.02)})}), Value(2.0)}), MakeArray(Args()), Mul(v_Side, Value(0.42)), Mul(v_Side, Value(0.45)), Value(0.004)});
}
}
}
(v_Cursor = Add(P2{v_Cursor, Add(P2{v_Span, CallMethod(v_Stream, K_Range, {Value(0.06), Value(0.3)})})}));
}
}
}
}
}
if (Truthy(Get(v_S, K_TrussRods))) {
{
Set(v_A, K_Finish, Get(g_Finishes, K_CastSteel));
{
Value t104_ = Iter(MakeArray({Neg(Value(0.95)), Neg(Value(0.4)), Value(0.4), Value(0.95)}));
for (size_t t105_ = 0u; t105_ < Length(t104_); ++t105_) {
Value v_Z = ElementAt(t104_, t105_);
{
Value v_Q = Mul(v_L, Value(0.13));
CallMethod(v_A, K_Tube, {F_RoundedPath(Value(), {MakeArray({MakeArray({Add(Div(Neg(v_L), Value(2.0)), Value(0.7)), Sub(v_Y, Value(0.05)), v_Z}), MakeArray({Neg(v_Q), Sub(v_Y, Value(0.46)), v_Z}), MakeArray({v_Q, Sub(v_Y, Value(0.46)), v_Z}), MakeArray({Sub(Div(v_L, Value(2.0)), Value(0.7)), Sub(v_Y, Value(0.05)), v_Z})}), Value(0.1)}), Value(0.017), Value(8.0)});
{
Value t106_ = Iter(MakeArray({Neg(v_Q), v_Q}));
for (size_t t107_ = 0u; t107_ < Length(t106_); ++t107_) {
Value v_X = ElementAt(t106_, t107_);
{
CallMethod(v_A, K_Cylinder, {MakeArray({v_X, Sub(v_Y, Value(0.12)), v_Z}), MakeArray({v_X, Sub(v_Y, Value(0.46)), v_Z}), Value(0.028), Value(9.0)});
CallMethod(v_A, K_Box, {v_X, Sub(v_Y, Value(0.47)), v_Z, Value(0.12), Value(0.03), Value(0.07)});
}
}
}
CallMethod(v_A, K_Lathe, {MakeArray({MakeArray({Value(0.017), Value(0.0)}), MakeArray({Value(0.034), Value(0.02)}), MakeArray({Value(0.034), Value(0.2)}), MakeArray({Value(0.017), Value(0.22)})}), Value(10.0), S_9, Neg(Value(0.11)), Sub(v_Y, Value(0.46)), v_Z});
}
}
}
}
}
return Value();
}

static Value F_ConstructSteps(const Value& This, Args A_)
{
Value v_A = A_[0];
Value v_X = A_[1];
Value v_SillY = A_[2];
Value v_HalfWidth = A_[3];
Value v_Side = A_[4];
Value v_Width = A_[5];
Value v_Count = A_[6];
Set(v_A, K_Finish, Get(g_Finishes, K_DarkSteel));
{
Value v_K = Value(0.0);
for (; Lt(v_K, v_Count); PostAdd(v_K, 1.0)) {
{
Value v_Y = Sub(Sub(v_SillY, Value(0.16)), Mul(v_K, Value(0.24)));
CallMethod(v_A, K_Box, {v_X, v_Y, Mul(v_Side, (Add(Sub(v_HalfWidth, Value(0.07)), Mul(v_K, Value(0.02))))), v_Width, Value(0.03), Value(0.2), Value(0.006)});
{
Value v_G = Value(0.0);
for (; Lt(v_G, Value(5.0)); PostAdd(v_G, 1.0)) {
CallMethod(v_A, K_Box, {v_X, Add(v_Y, Value(0.018)), Mul(v_Side, (Add(Add(Sub(v_HalfWidth, Value(0.15)), Mul(v_G, Value(0.036))), Mul(v_K, Value(0.02))))), Mul(v_Width, Value(0.96)), Value(0.008), Value(0.01), Value(0.0)});
}
}
}
}
}
Value v_Bottom = Sub(Sub(v_SillY, Value(0.16)), Mul((Sub(v_Count, Value(1.0))), Value(0.24)));
{
Value t108_ = Iter(MakeArray({Neg(Value(1.0)), Value(1.0)}));
for (size_t t109_ = 0u; t109_ < Length(t108_); ++t109_) {
Value v_E = ElementAt(t108_, t109_);
CallMethod(v_A, K_Box, {Add(v_X, Div(Mul(v_E, v_Width), Value(2.0))), Div((Add(v_SillY, v_Bottom)), Value(2.0)), Mul(v_Side, (Sub(v_HalfWidth, Value(0.07)))), Value(0.014), Add(Sub(v_SillY, v_Bottom), Value(0.06)), Value(0.18), Value(0.003)});
}
}
return Value();
}

static Value F_Handrail(const Value& This, Args A_)
{
Value v_A = A_[0];
Value v_Points = A_[1];
Value v_Radius = A_[2];
if (IsUndef(v_Radius)) v_Radius = Value(0.013);
Value v_Paint = A_[3];
if (IsUndef(v_Paint)) v_Paint = Get(g_Finishes, K_Stainless);
Set(v_A, K_Finish, v_Paint);
CallMethod(v_A, K_Tube, {F_RoundedPath(Value(), {v_Points, Value(0.05), Value(4.0)}), v_Radius, Value(8.0)});
return Value();
}

static Value F_VerticalGrab(const Value& This, Args A_)
{
Value v_A = A_[0];
Value v_X = A_[1];
Value v_Y0 = A_[2];
Value v_Y1 = A_[3];
Value v_Z = A_[4];
Value v_Side = A_[5];
Value v_Paint = A_[6];
if (IsUndef(v_Paint)) v_Paint = Get(g_Finishes, K_Stainless);
F_Handrail(Value(), {v_A, MakeArray({MakeArray({v_X, v_Y0, v_Z}), MakeArray({v_X, Add(v_Y0, Value(0.03)), Add(v_Z, Mul(v_Side, Value(0.055)))}), MakeArray({v_X, Sub(v_Y1, Value(0.03)), Add(v_Z, Mul(v_Side, Value(0.055)))}), MakeArray({v_X, v_Y1, v_Z})}), Value(0.014), v_Paint});
return Value();
}

static Value F_RivetRow(const Value& This, Args A_)
{
Value v_A = A_[0];
Value v_From = A_[1];
Value v_To = A_[2];
Value v_Pitch = A_[3];
Value v_Normal = A_[4];
Value v_Radius = A_[5];
if (IsUndef(v_Radius)) v_Radius = Value(0.0095);
Value v_L = Math_hypot({Sub(GetIndex(v_To, Value(0.0)), GetIndex(v_From, Value(0.0))), Sub(GetIndex(v_To, Value(1.0)), GetIndex(v_From, Value(1.0))), Sub(GetIndex(v_To, Value(2.0)), GetIndex(v_From, Value(2.0)))});
Value v_Count = Math_max({Value(1.0), Math_round({Div(v_L, v_Pitch)})});
{
Value v_I = Value(0.0);
for (; Le(v_I, v_Count); PostAdd(v_I, 1.0)) {
{
Value v_T = Div(v_I, v_Count);
CallMethod(v_A, K_Dome, {Add(GetIndex(v_From, Value(0.0)), Mul((Sub(GetIndex(v_To, Value(0.0)), GetIndex(v_From, Value(0.0)))), v_T)), Add(GetIndex(v_From, Value(1.0)), Mul((Sub(GetIndex(v_To, Value(1.0)), GetIndex(v_From, Value(1.0)))), v_T)), Add(GetIndex(v_From, Value(2.0)), Mul((Sub(GetIndex(v_To, Value(2.0)), GetIndex(v_From, Value(2.0)))), v_T)), v_Radius, Mul(v_Radius, Value(0.62)), GetIndex(v_Normal, Value(0.0)), GetIndex(v_Normal, Value(1.0)), GetIndex(v_Normal, Value(2.0)), Value(6.0), Value(2.0)});
}
}
}
return Value();
}

static Value F_Lamp(const Value& This, Args A_)
{
Value v_A = A_[0];
Value v_P = A_[1];
Value v_Direction = A_[2];
Value v_Radius = A_[3];
Value v_Light = A_[4];
Value v_Rim = A_[5];
Value v_Depth = A_[6];
if (IsUndef(v_Depth)) v_Depth = Value(0.09);
Value v_D = v_Direction;
Set(v_A, K_Finish, v_Rim);
CallMethod(v_A, K_Lathe, {MakeArray({MakeArray({Mul(v_Radius, Value(0.7)), Mul(Neg(v_Depth), v_D)}), MakeArray({Mul(v_Radius, Value(1.12)), Mul(Mul(Neg(v_Depth), Value(0.6)), v_D)}), MakeArray({Mul(v_Radius, Value(1.18)), Mul(Value(0.012), v_D)}), MakeArray({Mul(v_Radius, Value(1.1)), Mul(Value(0.024), v_D)}), MakeArray({v_Radius, Mul(Value(0.018), v_D)}), MakeArray({Mul(v_Radius, Value(0.98)), Value(0.0)})}), Value(24.0), S_9, GetIndex(v_P, Value(0.0)), GetIndex(v_P, Value(1.0)), GetIndex(v_P, Value(2.0))});
Set(v_A, K_Finish, v_Light);
CallMethod(v_A, K_Lathe, {MakeArray({MakeArray({Value(0.0), Mul(Value(0.012), v_D)}), MakeArray({Mul(v_Radius, Value(0.5)), Mul(Value(0.009), v_D)}), MakeArray({Mul(v_Radius, Value(0.99)), Value(0.0)})}), Value(24.0), S_9, GetIndex(v_P, Value(0.0)), GetIndex(v_P, Value(1.0)), GetIndex(v_P, Value(2.0))});
return Value();
}

static Value F_SurfaceLamp(const Value& This, Args A_)
{
Value v_A = A_[0];
Value v_P = A_[1];
Value v_N = A_[2];
Value v_Radius = A_[3];
Value v_Light = A_[4];
Value v_Rim = A_[5];
Value v_Yaw = Math_atan2({Neg(GetIndex(v_N, Value(2.0))), GetIndex(v_N, Value(0.0))});
Value v_Pitch = Math_asin({Math_max({Neg(Value(1.0)), Math_min({Value(1.0), GetIndex(v_N, Value(1.0))})})});
CallMethod(v_A, K_Within, {F_PlaceAt(Value(), {Add(GetIndex(v_P, Value(0.0)), Mul(GetIndex(v_N, Value(0.0)), Value(0.012))), Add(GetIndex(v_P, Value(1.0)), Mul(GetIndex(v_N, Value(1.0)), Value(0.012))), Add(GetIndex(v_P, Value(2.0)), Mul(GetIndex(v_N, Value(2.0)), Value(0.012))), v_Yaw, v_Pitch}), MakeFn([=](const Value& Self_, Args A_) mutable -> Value {
return F_Lamp(Value(), {v_A, MakeArray({Value(0.0), Value(0.0), Value(0.0)}), Value(1.0), v_Radius, v_Light, v_Rim, Value(0.12)});
return Value();
})});
return Value();
}

static Value F_LouvreBank(const Value& This, Args A_)
{
Value v_A = A_[0];
Value v_X = A_[1];
Value v_Y = A_[2];
Value v_Z = A_[3];
Value v_Side = A_[4];
Value v_Width = A_[5];
Value v_Height = A_[6];
Value v_Paint = A_[7];
Set(v_A, K_Finish, Get(g_Finishes, K_Grille));
CallMethod(v_A, K_Box, {v_X, v_Y, Sub(v_Z, Mul(v_Side, Value(0.012))), v_Width, v_Height, Value(0.012), Value(0.0)});
Set(v_A, K_Finish, v_Paint);
Value v_Count = Math_round({Div(v_Height, Value(0.052))});
{
Value v_K = Value(0.0);
for (; Lt(v_K, v_Count); PostAdd(v_K, 1.0)) {
{
Value v_Py = Add(Sub(v_Y, Div(v_Height, Value(2.0))), Div(Mul(v_Height, (Add(v_K, Value(0.5)))), v_Count));
CallMethod(v_A, K_Within, {F_PlaceAt(Value(), {v_X, v_Py, v_Z, Value(0.0), Value(0.0), Mul(v_Side, Value(0.62))}), MakeFn([=](const Value& Self_, Args A_) mutable -> Value {
return CallMethod(v_A, K_Box, {Value(0.0), Value(0.0), Value(0.0), v_Width, Value(0.006), Value(0.05), Value(0.002)});
return Value();
})});
}
}
}
{
Value t110_ = Iter(MakeArray({Neg(Value(1.0)), Value(1.0)}));
for (size_t t111_ = 0u; t111_ < Length(t110_); ++t111_) {
Value v_E = ElementAt(t110_, t111_);
{
CallMethod(v_A, K_Box, {Add(v_X, Div(Mul(v_E, v_Width), Value(2.0))), v_Y, v_Z, Value(0.03), Add(v_Height, Value(0.05)), Value(0.034), Value(0.006)});
CallMethod(v_A, K_Box, {v_X, Add(v_Y, Div(Mul(v_E, v_Height), Value(2.0))), v_Z, Add(v_Width, Value(0.05)), Value(0.028), Value(0.034), Value(0.006)});
}
}
}
return Value();
}

static Value F_Insulator(const Value& This, Args A_)
{
Value v_A = A_[0];
Value v_X = A_[1];
Value v_Y = A_[2];
Value v_Z = A_[3];
Value v_Height = A_[4];
Value v_Modern = A_[5];
Set(v_A, K_Finish, (Truthy(v_Modern) ? Value(Get(g_Finishes, K_CeramicGrey)) : Value(Get(g_Finishes, K_Ceramic))));
Value v_Profile = MakeArray({MakeArray({Value(0.03), Value(0.0)})});
Value v_Sheds = Value(4.0);
{
Value v_K = Value(0.0);
for (; Lt(v_K, v_Sheds); PostAdd(v_K, 1.0)) {
{
Value v_T = Div((Add(v_K, Value(0.2))), v_Sheds);
CallMethod(v_Profile, K_push, {MakeArray({Value(0.034), Mul(v_Height, v_T)}), MakeArray({Value(0.068), Mul(v_Height, (Add(v_T, Value(0.08))))}), MakeArray({Value(0.066), Mul(v_Height, (Add(v_T, Value(0.11))))}), MakeArray({Value(0.034), Mul(v_Height, (Add(v_T, Value(0.17))))})});
}
}
}
CallMethod(v_Profile, K_push, {MakeArray({Value(0.03), v_Height})});
CallMethod(v_A, K_Lathe, {v_Profile, Value(14.0), S_10, v_X, v_Y, v_Z});
return Value();
}

static Value F_ConstructPantograph(const Value& This, Args A_)
{
Value v_A = A_[0];
Value v_X = A_[1];
Value v_RoofY = A_[2];
Value v_WireY = A_[3];
Value v_Style = A_[4];
Value v_Raised = A_[5];
Value v_Paint = A_[6];
Value v_Modern = Value(SEq(v_Style, S_31));
{
Value t112_ = Iter(MakeArray({Neg(Value(0.55)), Value(0.55)}));
for (size_t t113_ = 0u; t113_ < Length(t112_); ++t113_) {
Value v_Dx = ElementAt(t112_, t113_);
{
Value t114_ = Iter(MakeArray({Neg(Value(0.45)), Value(0.45)}));
for (size_t t115_ = 0u; t115_ < Length(t114_); ++t115_) {
Value v_Z = ElementAt(t114_, t115_);
F_Insulator(Value(), {v_A, Add(v_X, v_Dx), Sub(v_RoofY, Value(0.03)), v_Z, Value(0.24), v_Modern});
}
}
}
}
Value v_Y0 = Add(v_RoofY, Value(0.24));
Set(v_A, K_Finish, v_Paint);
{
Value t116_ = Iter(MakeArray({Neg(Value(0.45)), Value(0.45)}));
for (size_t t117_ = 0u; t117_ < Length(t116_); ++t117_) {
Value v_Z = ElementAt(t116_, t117_);
CallMethod(v_A, K_Box, {v_X, v_Y0, v_Z, Value(1.5), Value(0.06), Value(0.05), Value(0.01)});
}
}
{
Value t118_ = Iter(MakeArray({Neg(Value(0.7)), Value(0.0), Value(0.7)}));
for (size_t t119_ = 0u; t119_ < Length(t118_); ++t119_) {
Value v_Dx = ElementAt(t118_, t119_);
CallMethod(v_A, K_Box, {Add(v_X, v_Dx), v_Y0, Value(0.0), Value(0.05), Value(0.06), Value(0.95), Value(0.01)});
}
}
Value v_Rise = (Truthy(v_Raised) ? Value(Sub(Sub(v_WireY, v_Y0), Value(0.06))) : Value(Value(0.3)));
Value v_Head = Add(v_Y0, v_Rise);
if (Truthy(v_Modern)) {
{
Value v_Lower = Value(1.55);
Value v_Upper = Value(1.85);
Value v_Foot = MakeArray({Value(0.62), Value(0.06)});
Value v_Top = MakeArray({Value(0.28), v_Rise});
Value v_Dx = Sub(GetIndex(v_Top, Value(0.0)), GetIndex(v_Foot, Value(0.0)));
Value v_Dy = Sub(GetIndex(v_Top, Value(1.0)), GetIndex(v_Foot, Value(1.0)));
Value v_D = Math_min({Math_hypot({v_Dx, v_Dy}), Sub(Add(v_Lower, v_Upper), Value(0.02))});
Value v_Along = Div((Add(Sub(Mul(v_Lower, v_Lower), Mul(v_Upper, v_Upper)), Mul(v_D, v_D))), (Mul(Value(2.0), v_D)));
Value v_Off = Math_sqrt({Math_max({Value(0.0), Sub(Mul(v_Lower, v_Lower), Mul(v_Along, v_Along))})});
Value v_Knee = MakeArray({Sub(Add(GetIndex(v_Foot, Value(0.0)), Mul(Div(v_Dx, v_D), v_Along)), Mul(Div(v_Dy, v_D), v_Off)), Add(Add(GetIndex(v_Foot, Value(1.0)), Mul(Div(v_Dy, v_D), v_Along)), Mul(Div(v_Dx, v_D), v_Off))});
CallMethod(v_A, K_Cylinder, {MakeArray({Add(v_X, GetIndex(v_Foot, Value(0.0))), Add(v_Y0, GetIndex(v_Foot, Value(1.0))), Value(0.0)}), MakeArray({Add(v_X, GetIndex(v_Knee, Value(0.0))), Add(v_Y0, GetIndex(v_Knee, Value(1.0))), Value(0.0)}), Value(0.05), Value(14.0)});
CallMethod(v_A, K_Cylinder, {MakeArray({Add(v_X, GetIndex(v_Foot, Value(0.0))), Add(v_Y0, Value(0.06)), Neg(Value(0.38))}), MakeArray({Add(v_X, GetIndex(v_Foot, Value(0.0))), Add(v_Y0, Value(0.06)), Value(0.38)}), Value(0.045), Value(12.0)});
CallMethod(v_A, K_Cylinder, {MakeArray({Sub(Add(v_X, GetIndex(v_Foot, Value(0.0))), Value(0.24)), Add(v_Y0, Value(0.04)), Value(0.1)}), MakeArray({Add(Add(v_X, GetIndex(v_Knee, Value(0.0))), Value(0.05)), Sub(Add(v_Y0, GetIndex(v_Knee, Value(1.0))), Value(0.14)), Value(0.05)}), Value(0.018), Value(8.0)});
{
Value t120_ = Iter(MakeArray({Neg(Value(1.0)), Value(1.0)}));
for (size_t t121_ = 0u; t121_ < Length(t120_); ++t121_) {
Value v_Z = ElementAt(t120_, t121_);
CallMethod(v_A, K_Cylinder, {MakeArray({Add(v_X, GetIndex(v_Knee, Value(0.0))), Add(v_Y0, GetIndex(v_Knee, Value(1.0))), Mul(v_Z, Value(0.05))}), MakeArray({Add(v_X, GetIndex(v_Top, Value(0.0))), Sub(Add(v_Y0, GetIndex(v_Top, Value(1.0))), Value(0.05)), Mul(v_Z, Value(0.3))}), Value(0.026), Value(10.0)});
}
}
CallMethod(v_A, K_Cylinder, {MakeArray({Add(v_X, GetIndex(v_Knee, Value(0.0))), Add(v_Y0, GetIndex(v_Knee, Value(1.0))), Neg(Value(0.12))}), MakeArray({Add(v_X, GetIndex(v_Knee, Value(0.0))), Add(v_Y0, GetIndex(v_Knee, Value(1.0))), Value(0.12)}), Value(0.042), Value(12.0)});
Set(v_A, K_Finish, Get(g_Finishes, K_Rubber));
CallMethod(v_A, K_Lathe, {MakeArray({MakeArray({Value(0.03), Value(0.0)}), MakeArray({Value(0.09), Value(0.02)}), MakeArray({Value(0.1), Value(0.09)}), MakeArray({Value(0.09), Value(0.2)}), MakeArray({Value(0.1), Value(0.27)}), MakeArray({Value(0.03), Value(0.3)})}), Value(16.0), S_9, Sub(v_X, Value(0.2)), Add(v_Y0, Value(0.1)), Value(0.0)});
Set(v_A, K_Finish, v_Paint);
CallMethod(v_A, K_Cylinder, {MakeArray({Add(v_X, Value(0.28)), Sub(v_Head, Value(0.05)), Neg(Value(0.42))}), MakeArray({Add(v_X, Value(0.28)), Sub(v_Head, Value(0.05)), Value(0.42)}), Value(0.02), Value(9.0)});
{
Value t122_ = Iter(MakeArray({Value(0.06), Value(0.5)}));
for (size_t t123_ = 0u; t123_ < Length(t122_); ++t123_) {
Value v_Lead = ElementAt(t122_, t123_);
{
Set(v_A, K_Finish, Get(g_Finishes, K_DarkSteel));
CallMethod(v_A, K_Box, {Add(v_X, v_Lead), v_Head, Value(0.0), Value(0.045), Value(0.035), Value(1.1), Value(0.008)});
Set(v_A, K_Finish, Get(g_Finishes, K_Aluminium));
{
Value t124_ = Iter(MakeArray({Neg(Value(1.0)), Value(1.0)}));
for (size_t t125_ = 0u; t125_ < Length(t124_); ++t125_) {
Value v_Z = ElementAt(t124_, t125_);
CallMethod(v_A, K_Tube, {F_RoundedPath(Value(), {MakeArray({MakeArray({Add(v_X, v_Lead), v_Head, Mul(v_Z, Value(0.54))}), MakeArray({Add(v_X, v_Lead), Sub(v_Head, Value(0.02)), Mul(v_Z, Value(0.72))}), MakeArray({Add(v_X, v_Lead), Sub(v_Head, Value(0.2)), Mul(v_Z, Value(0.88))})}), Value(0.16)}), Value(0.014), Value(8.0)});
}
}
}
}
}
{
Value t126_ = Iter(MakeArray({Neg(Value(0.34)), Value(0.34)}));
for (size_t t127_ = 0u; t127_ < Length(t126_); ++t127_) {
Value v_Z = ElementAt(t126_, t127_);
CallMethod(v_A, K_Box, {Add(v_X, Value(0.28)), Sub(v_Head, Value(0.025)), v_Z, Value(0.48), Value(0.022), Value(0.03), Value(0.006)});
}
}
}
} else {
{
Value v_Mid = Add(v_Y0, Mul(v_Rise, Value(0.5)));
Value v_Spread = (Truthy(v_Raised) ? Value(Value(0.95)) : Value(Value(1.4)));
{
Value t128_ = Iter(MakeArray({Neg(Value(1.0)), Value(1.0)}));
for (size_t t129_ = 0u; t129_ < Length(t128_); ++t129_) {
Value v_Lead = ElementAt(t128_, t129_);
{
CallMethod(v_A, K_Cylinder, {MakeArray({Add(v_X, Mul(v_Lead, Value(0.42))), Add(v_Y0, Value(0.05)), Neg(Value(0.48))}), MakeArray({Add(v_X, Mul(v_Lead, Value(0.42))), Add(v_Y0, Value(0.05)), Value(0.48)}), Value(0.032), Value(10.0)});
{
Value t130_ = Iter(MakeArray({Neg(Value(1.0)), Value(1.0)}));
for (size_t t131_ = 0u; t131_ < Length(t130_); ++t131_) {
Value v_Z = ElementAt(t130_, t131_);
{
CallMethod(v_A, K_Cylinder, {MakeArray({Add(v_X, Mul(v_Lead, Value(0.42))), Add(v_Y0, Value(0.05)), Mul(v_Z, Value(0.45))}), MakeArray({Add(v_X, Mul(v_Lead, v_Spread)), v_Mid, Mul(v_Z, Value(0.42))}), Value(0.022), Value(9.0)});
CallMethod(v_A, K_Cylinder, {MakeArray({Add(v_X, Mul(v_Lead, v_Spread)), v_Mid, Mul(v_Z, Value(0.42))}), MakeArray({Add(v_X, Mul(v_Lead, Value(0.08))), Sub(v_Head, Value(0.05)), Mul(v_Z, Value(0.36))}), Value(0.019), Value(9.0)});
}
}
}
CallMethod(v_A, K_Cylinder, {MakeArray({Add(v_X, Mul(v_Lead, Value(0.42))), Add(v_Y0, Value(0.05)), Neg(Value(0.45))}), MakeArray({Add(v_X, Mul(v_Lead, v_Spread)), v_Mid, Value(0.42)}), Value(0.012), Value(7.0)});
CallMethod(v_A, K_Cylinder, {MakeArray({Add(v_X, Mul(v_Lead, v_Spread)), v_Mid, Neg(Value(0.44))}), MakeArray({Add(v_X, Mul(v_Lead, v_Spread)), v_Mid, Value(0.44)}), Value(0.02), Value(9.0)});
Set(v_A, K_Finish, Get(g_Finishes, K_DarkSteel));
CallMethod(v_A, K_Spring, {Add(v_X, Mul(v_Lead, Value(0.2))), Add(v_Y0, Value(0.02)), Value(0.2), Value(0.03), Value(0.006), Value(0.2), Value(9.0)});
Set(v_A, K_Finish, v_Paint);
}
}
}
{
Value t132_ = Iter(MakeArray({Neg(Value(0.12)), Value(0.12)}));
for (size_t t133_ = 0u; t133_ < Length(t132_); ++t133_) {
Value v_Lead = ElementAt(t132_, t133_);
CallMethod(v_A, K_Box, {Add(v_X, v_Lead), v_Head, Value(0.0), Value(0.05), Value(0.03), Value(1.0), Value(0.008)});
}
}
Set(v_A, K_Finish, Get(g_Finishes, K_Copper));
{
Value t134_ = Iter(MakeArray({Neg(Value(1.0)), Value(1.0)}));
for (size_t t135_ = 0u; t135_ < Length(t134_); ++t135_) {
Value v_Z = ElementAt(t134_, t135_);
CallMethod(v_A, K_Tube, {F_RoundedPath(Value(), {MakeArray({MakeArray({v_X, v_Head, Mul(v_Z, Value(0.48))}), MakeArray({v_X, Sub(v_Head, Value(0.02)), Mul(v_Z, Value(0.68))}), MakeArray({v_X, Sub(v_Head, Value(0.24)), Mul(v_Z, Value(0.88))})}), Value(0.18)}), Value(0.018), Value(8.0)});
}
}
}
}
Set(v_A, K_Finish, Get(g_Finishes, K_Copper));
CallMethod(v_A, K_Tube, {F_RoundedPath(Value(), {MakeArray({MakeArray({Sub(v_X, Value(0.75)), v_Y0, Value(0.3)}), MakeArray({Sub(v_X, Value(1.1)), Add(v_Y0, Value(0.03)), Value(0.3)}), MakeArray({Sub(v_X, Value(1.7)), Add(v_RoofY, Value(0.18)), Value(0.3)}), MakeArray({Sub(v_X, Value(2.6)), Add(v_RoofY, Value(0.16)), Value(0.3)})}), Value(0.2)}), Value(0.013), Value(7.0)});
{
Value t136_ = Iter(MakeArray({Neg(Value(1.75)), Neg(Value(2.6))}));
for (size_t t137_ = 0u; t137_ < Length(t136_); ++t137_) {
Value v_Dx = ElementAt(t136_, t137_);
F_Insulator(Value(), {v_A, Add(v_X, v_Dx), Sub(v_RoofY, Value(0.05)), Value(0.3), Value(0.2), v_Modern});
}
}
return Value();
}

static Value F_ConstructTrolleyPole(const Value& This, Args A_)
{
Value v_A = A_[0];
Value v_X = A_[1];
Value v_RoofY = A_[2];
Value v_WireY = A_[3];
Value v_Direction = A_[4];
Set(v_A, K_Finish, Get(g_Finishes, K_TimberDark));
CallMethod(v_A, K_Box, {v_X, Add(v_RoofY, Value(0.05)), Value(0.0), Value(1.9), Value(0.05), Value(0.42)});
Set(v_A, K_Finish, Get(g_Finishes, K_CastSteel));
CallMethod(v_A, K_Lathe, {MakeArray({MakeArray({Value(0.16), Value(0.0)}), MakeArray({Value(0.16), Value(0.04)}), MakeArray({Value(0.09), Value(0.07)}), MakeArray({Value(0.07), Value(0.2)}), MakeArray({Value(0.0), Value(0.2)})}), Value(18.0), S_10, v_X, Add(v_RoofY, Value(0.07)), Value(0.0)});
CallMethod(v_A, K_Cylinder, {MakeArray({Sub(v_X, Mul(Value(0.2), v_Direction)), Add(v_RoofY, Value(0.28)), Value(0.0)}), MakeArray({Add(v_X, Mul(Value(0.4), v_Direction)), Add(v_RoofY, Value(0.3)), Value(0.0)}), Value(0.045), Value(12.0)});
Value v_Tip = MakeArray({Sub(v_X, Mul(Value(4.3), v_Direction)), Sub(v_WireY, Value(0.05)), Value(0.0)});
CallMethod(v_A, K_Cylinder, {MakeArray({Add(v_X, Mul(Value(0.35), v_Direction)), Add(v_RoofY, Value(0.26)), Value(0.0)}), v_Tip, Value(0.024), Value(10.0)});
Set(v_A, K_Finish, Get(g_Finishes, K_Copper));
CallMethod(v_A, K_Lathe, {MakeArray({MakeArray({Value(0.02), Neg(Value(0.025))}), MakeArray({Value(0.055), Neg(Value(0.022))}), MakeArray({Value(0.04), Value(0.0)}), MakeArray({Value(0.055), Value(0.022)}), MakeArray({Value(0.02), Value(0.025)})}), Value(16.0), S_11, GetIndex(v_Tip, Value(0.0)), Add(GetIndex(v_Tip, Value(1.0)), Value(0.03)), Value(0.0)});
Set(v_A, K_Finish, Get(g_Finishes, K_DarkSteel));
{
Value t138_ = Iter(MakeArray({Neg(Value(0.1)), Value(0.1)}));
for (size_t t139_ = 0u; t139_ < Length(t138_); ++t139_) {
Value v_Z = ElementAt(t138_, t139_);
CallMethod(v_A, K_Spring, {v_X, Add(v_RoofY, Value(0.24)), v_Z, Value(0.035), Value(0.007), Value(0.2), Value(9.0)});
}
}
Set(v_A, K_Finish, Get(g_Finishes, K_Canvas));
CallMethod(v_A, K_Tube, {MakeArray({MakeArray({GetIndex(v_Tip, Value(0.0)), GetIndex(v_Tip, Value(1.0)), Value(0.0)}), MakeArray({Sub(GetIndex(v_Tip, Value(0.0)), Mul(Value(0.05), v_Direction)), Sub(v_RoofY, Value(0.2)), Value(0.1)}), MakeArray({Add(GetIndex(v_Tip, Value(0.0)), Mul(Value(0.5), v_Direction)), Sub(v_RoofY, Value(1.6)), Value(0.25)})}), Value(0.006), Value(5.0)});
return Value();
}

static Value F_RoofUnit(const Value& This, Args A_)
{
Value v_A = A_[0];
Value v_X = A_[1];
Value v_RoofY = A_[2];
Value v_Length = A_[3];
Value v_Width = A_[4];
Value v_Height = A_[5];
Value v_Paint = A_[6];
Value v_Fans = A_[7];
Set(v_A, K_Finish, v_Paint);
CallMethod(v_A, K_Box, {v_X, Sub(Add(v_RoofY, Div(v_Height, Value(2.0))), Value(0.05)), Value(0.0), v_Length, v_Height, v_Width, Value(0.05)});
CallMethod(v_A, K_Box, {v_X, Sub(v_RoofY, Value(0.02)), Value(0.0), Add(v_Length, Value(0.12)), Value(0.06), Add(v_Width, Value(0.12)), Value(0.01)});
{
Value t140_ = Iter(MakeArray({Neg(Value(1.0)), Value(1.0)}));
for (size_t t141_ = 0u; t141_ < Length(t140_); ++t141_) {
Value v_Side = ElementAt(t140_, t141_);
F_LouvreBank(Value(), {v_A, v_X, Sub(Add(v_RoofY, Div(v_Height, Value(2.0))), Value(0.05)), Mul(v_Side, (Add(Div(v_Width, Value(2.0)), Value(0.004)))), v_Side, Mul(v_Length, Value(0.72)), Mul(v_Height, Value(0.5)), v_Paint});
}
}
{
Value v_K = Value(0.0);
for (; Lt(v_K, v_Fans); PostAdd(v_K, 1.0)) {
{
Value v_Fx = Add(Sub(v_X, Div(v_Length, Value(2.0))), Div(Mul(v_Length, (Add(v_K, Value(0.5)))), v_Fans));
Value v_R = Math_min({Value(0.32), Mul(Div(v_Length, v_Fans), Value(0.38)), Mul(v_Width, Value(0.36))});
F_FanGrille(Value(), {v_A, v_Fx, Sub(Add(v_RoofY, v_Height), Value(0.05)), Value(0.0), v_R});
}
}
}
return Value();
}

static Value F_FanGrille(const Value& This, Args A_)
{
Value v_A = A_[0];
Value v_X = A_[1];
Value v_Y = A_[2];
Value v_Z = A_[3];
Value v_R = A_[4];
Set(v_A, K_Finish, Get(g_Finishes, K_Grille));
CallMethod(v_A, K_Lathe, {MakeArray({MakeArray({Value(0.0), Value(0.006)}), MakeArray({v_R, Value(0.006)})}), Value(28.0), S_10, v_X, v_Y, v_Z});
Set(v_A, K_Finish, Get(g_Finishes, K_DarkSteel));
CallMethod(v_A, K_Lathe, {MakeArray({MakeArray({v_R, Neg(Value(0.01))}), MakeArray({v_R, Value(0.045)}), MakeArray({Mul(v_R, Value(1.1)), Value(0.05)}), MakeArray({Mul(v_R, Value(1.14)), Value(0.03)}), MakeArray({Mul(v_R, Value(1.14)), Neg(Value(0.01))})}), Value(32.0), S_10, v_X, v_Y, v_Z});
CallMethod(v_A, K_Lathe, {MakeArray({MakeArray({Value(0.0), Value(0.05)}), MakeArray({Mul(v_R, Value(0.2)), Value(0.05)}), MakeArray({Mul(v_R, Value(0.22)), Value(0.02)})}), Value(16.0), S_10, v_X, v_Y, v_Z});
{
Value v_K = Value(0.0);
for (; Lt(v_K, Value(7.0)); PostAdd(v_K, 1.0)) {
{
Value v_T = Mul(Mul(Div(v_K, Value(7.0)), Value(3.141592653589793)), Value(2.0));
CallMethod(v_A, K_Within, {F_PlaceAt(Value(), {v_X, Add(v_Y, Value(0.018)), v_Z, v_T, Value(0.0), Value(0.45)}), MakeFn([=](const Value& Self_, Args A_) mutable -> Value {
return CallMethod(v_A, K_Box, {Mul(v_R, Value(0.58)), Value(0.0), Value(0.0), Mul(v_R, Value(0.74)), Value(0.008), Mul(v_R, Value(0.34)), Value(0.003)});
return Value();
})});
}
}
}
{
Value t142_ = Iter(MakeArray({Value(0.4), Value(0.62), Value(0.84)}));
for (size_t t143_ = 0u; t143_ < Length(t142_); ++t143_) {
Value v_F = ElementAt(t142_, t143_);
CallMethod(v_A, K_Lathe, {MakeArray({MakeArray({Mul(v_R, v_F), Value(0.046)}), MakeArray({Add(Mul(v_R, v_F), Value(0.006)), Value(0.052)}), MakeArray({Add(Mul(v_R, v_F), Value(0.012)), Value(0.046)})}), Value(28.0), S_10, v_X, v_Y, v_Z});
}
}
{
Value v_K = Value(0.0);
for (; Lt(v_K, Value(4.0)); PostAdd(v_K, 1.0)) {
CallMethod(v_A, K_Within, {F_PlaceAt(Value(), {v_X, Add(v_Y, Value(0.049)), v_Z, Div(Mul(v_K, Value(3.141592653589793)), Value(4.0))}), MakeFn([=](const Value& Self_, Args A_) mutable -> Value {
return CallMethod(v_A, K_Box, {Value(0.0), Value(0.0), Value(0.0), Mul(v_R, Value(2.0)), Value(0.008), Value(0.012), Value(0.002)});
return Value();
})});
}
}
return Value();
}

static Value F_TorpedoVents(const Value& This, Args A_)
{
Value v_A = A_[0];
Value v_From = A_[1];
Value v_To = A_[2];
Value v_Y = A_[3];
Value v_Z = A_[4];
Value v_Pitch = A_[5];
Value v_Paint = A_[6];
Set(v_A, K_Finish, v_Paint);
{
Value v_X = v_From;
for (; Le(v_X, v_To); (v_X = Add(P2{v_X, v_Pitch}))) {
{
CallMethod(v_A, K_Cylinder, {MakeArray({v_X, Sub(v_Y, Value(0.05)), v_Z}), MakeArray({v_X, Add(v_Y, Value(0.1)), v_Z}), Value(0.055), Value(12.0)});
CallMethod(v_A, K_Lathe, {MakeArray({MakeArray({Value(0.0), Neg(Value(0.17))}), MakeArray({Value(0.05), Neg(Value(0.15))}), MakeArray({Value(0.085), Neg(Value(0.06))}), MakeArray({Value(0.085), Value(0.06)}), MakeArray({Value(0.05), Value(0.15)}), MakeArray({Value(0.0), Value(0.17)})}), Value(14.0), S_9, v_X, Add(v_Y, Value(0.15)), v_Z});
}
}
}
return Value();
}

static Value F_ConstructInterior(const Value& This, Args A_)
{
Value v_A = A_[0];
Value v_S = A_[1];
Value v_Stream = A_[2];
Value t144_ = v_S;
Value v_From = Get(t144_, K_From);
Value v_To = Get(t144_, K_To);
Value v_Y = Get(t144_, K_FloorY);
Value v_W = Get(t144_, K_HalfWidth);
Value v_Mid = Div((Add(v_From, v_To)), Value(2.0));
Set(v_A, K_Finish, Get(g_Finishes, K_InteriorFloor));
CallMethod(v_A, K_Box, {v_Mid, Sub(v_Y, Value(0.03)), Value(0.0), Sub(v_To, v_From), Value(0.06), Mul(v_W, Value(2.0)), Value(0.0)});
Set(v_A, K_Finish, (SEq(Get(v_S, K_Era), S_32) ? Value(Get(g_Finishes, K_InteriorTimber)) : Value(Get(g_Finishes, K_InteriorPanel))));
CallMethod(v_A, K_Box, {v_Mid, Get(v_S, K_CeilingY), Value(0.0), Sub(v_To, v_From), Value(0.03), Mul(v_W, Value(1.7)), Value(0.0)});
Value v_Clear = MakeFn([=](const Value& Self_, Args A_) mutable -> Value {
Value v_X = A_[0];
Value v_Margin = A_[1];
return CallMethod(Get(v_S, K_Avoid), K_every, {MakeFn([=](const Value& Self_, Args A_) mutable -> Value {
Value t145_ = A_[0];
Value v_Low = GetIndex(t145_, Value(0.0));
Value v_High = GetIndex(t145_, Value(1.0));
return ([&]() -> Value { Value l_ = Value(Lt(Add(v_X, v_Margin), v_Low)); if (Truthy(l_)) return l_; return Value(Gt(Sub(v_X, v_Margin), v_High)); }());
return Value();
})});
return Value();
});
Value v_Pitch = (SEq(Get(v_S, K_Era), S_32) ? Value(Value(0.92)) : Value((SEq(Get(v_S, K_Era), S_33) ? Value(Value(0.98)) : Value(Value(0.86)))));
Value v_Dim = MakeFn([=](const Value& Self_, Args A_) mutable -> Value {
Value v_F = A_[0];
Value v_Occlusion = A_[1];
return (([&]() -> Value { Value o_ = NewObject(); Assign(o_, v_F); Set(o_, K_Occlusion, v_Occlusion); return o_; }()));
return Value();
});
Value v_Cushion = Call(v_Dim, Value(), {Get(v_S, K_Seat), Value(0.45)});
Value v_Leg = Call(v_Dim, Value(), {(SEq(Get(v_S, K_Era), S_30) ? Value(Get(g_Finishes, K_Aluminium)) : Value(Get(g_Finishes, K_CastSteel))), Value(0.4)});
Value v_SeatShape = MakeFn([=](const Value& Self_, Args A_) mutable -> Value {
Value v_Direction = A_[0];
return F_FilletOutline(Value(), {MakeArray({MakeArray({Mul(Neg(Value(0.24)), v_Direction), Value(0.36), Value(0.05)}), MakeArray({Mul(Value(0.24), v_Direction), Value(0.39), Value(0.07)}), MakeArray({Mul(Value(0.24), v_Direction), Value(0.47), Value(0.06)}), MakeArray({Mul(Neg(Value(0.12)), v_Direction), Value(0.46), Value(0.05)}), MakeArray({Mul(Neg(Value(0.21)), v_Direction), Value(1.06), Value(0.06)}), MakeArray({Mul(Neg(Value(0.29)), v_Direction), Value(1.12), Value(0.05)}), MakeArray({Mul(Neg(Value(0.33)), v_Direction), Value(1.08), Value(0.04)})}), Value(3.0)});
return Value();
});
if (SEq(Get(v_S, K_Layout), S_34)) {
{
{
Value t146_ = Iter(MakeArray({Neg(Value(1.0)), Value(1.0)}));
for (size_t t147_ = 0u; t147_ < Length(t146_); ++t147_) {
Value v_Side = ElementAt(t146_, t147_);
{
{
Value v_X = Add(v_From, Value(0.5));
for (; Lt(v_X, Sub(v_To, Value(0.5))); (v_X = Add(P2{v_X, Value(0.52)}))) {
{
if (!Truthy(Call(v_Clear, Value(), {v_X, Value(0.3)}))) {
continue;
}
Set(v_A, K_Finish, v_Cushion);
CallMethod(v_A, K_Within, {F_PlaceAt(Value(), {v_X, v_Y, Mul(v_Side, (Sub(v_W, Value(0.36)))), Div(Mul(v_Side, Value(3.141592653589793)), Value(2.0))}), MakeFn([=](const Value& Self_, Args A_) mutable -> Value {
return CallMethod(v_A, K_Prism, {Call(v_SeatShape, Value(), {Value(1.0)}), MakeArray(Args()), Neg(Value(0.235)), Value(0.235), Value(0.02)});
return Value();
})});
}
}
}
}
}
}
}
} else {
{
Box v_Facing = NewBox(Value(1.0));
{
Value v_X = Add(v_From, Value(0.6));
for (; Lt(v_X, Sub(v_To, Value(0.6))); (v_X = Add(P2{v_X, v_Pitch}))) {
{
if (SEq(Get(v_S, K_Era), S_32)) {
((*v_Facing) = Neg((*v_Facing)));
}
if (!Truthy(Call(v_Clear, Value(), {v_X, Value(0.42)}))) {
continue;
}
{
Value t148_ = Iter(MakeArray({Neg(Value(1.0)), Value(1.0)}));
for (size_t t149_ = 0u; t149_ < Length(t148_); ++t149_) {
Value v_Side = ElementAt(t148_, t149_);
{
Value v_Inner = (SEq(Get(v_S, K_Layout), S_35) ? Value(Value(0.3)) : Value(Value(0.27)));
Value v_Outer = Sub(v_W, Value(0.05));
Set(v_A, K_Finish, v_Cushion);
CallMethod(v_A, K_Within, {F_PlaceAt(Value(), {v_X, v_Y, Value(0.0)}), MakeFn([=](const Value& Self_, Args A_) mutable -> Value {
Value v_Half = Div((Sub(v_Outer, v_Inner)), Value(2.0));
{
Value t150_ = Iter(MakeArray({Add(v_Inner, Mul(v_Half, Value(0.49))), Sub(v_Outer, Mul(v_Half, Value(0.49)))}));
for (size_t t151_ = 0u; t151_ < Length(t150_); ++t151_) {
Value v_Place = ElementAt(t150_, t151_);
CallMethod(v_A, K_Prism, {Call(v_SeatShape, Value(), {(*v_Facing)}), MakeArray(Args()), Mul(v_Side, (Sub(v_Place, Mul(v_Half, Value(0.47))))), Mul(v_Side, (Add(v_Place, Mul(v_Half, Value(0.47))))), Value(0.022)});
}
}
Set(v_A, K_Finish, v_Leg);
CallMethod(v_A, K_Box, {Value(0.0), Value(0.19), Mul(v_Side, (Add(v_Inner, Value(0.12)))), Value(0.32), Value(0.38), Value(0.04)});
CallMethod(v_A, K_Box, {Mul(Neg(Value(0.05)), (*v_Facing)), Value(0.62), Mul(v_Side, (Sub(v_Inner, Value(0.02)))), Value(0.36), Value(0.045), Value(0.045)});
return Value();
})});
}
}
}
if ((SEq(Get(v_S, K_Layout), S_35) && SEq(P2{Mod(P2{Math_round({Div((Sub(v_X, v_From)), v_Pitch)}), Value(2.0)}), Value(0.0)}))) {
{
Set(P2{v_A, Call(v_Dim, Value(), {Get(g_Finishes, K_InteriorTimber), Value(0.4)})}, K_Finish);
CallMethod(v_A, K_Box, {Sub(v_X, Value(0.46)), Add(v_Y, Value(1.0)), Mul(v_W, Value(0.42)), Value(0.04), Value(2.0), Mul(v_W, Value(1.1))});
}
}
}
}
}
}
}
Set(P2{v_A, Call(v_Dim, Value(), {(SEq(Get(v_S, K_Era), S_32) ? Value(Get(g_Finishes, K_Brass)) : Value(Get(g_Finishes, K_Stainless))), Value(0.5)})}, K_Finish);
{
Value t152_ = Iter(MakeArray({Neg(Value(1.0)), Value(1.0)}));
for (size_t t153_ = 0u; t153_ < Length(t152_); ++t153_) {
Value v_Side = ElementAt(t152_, t153_);
{
CallMethod(v_A, K_Cylinder, {MakeArray({Add(v_From, Value(0.3)), Sub(Get(v_S, K_CeilingY), Value(0.3)), Mul(v_Side, (Sub(v_W, Value(0.32))))}), MakeArray({Sub(v_To, Value(0.3)), Sub(Get(v_S, K_CeilingY), Value(0.3)), Mul(v_Side, (Sub(v_W, Value(0.32))))}), Value(0.016), Value(7.0)});
if (!SEq(Get(v_S, K_Layout), S_34)) {
{
Value t154_ = Iter(MakeArray({Value(0.08), Value(0.17), Value(0.26)}));
for (size_t t155_ = 0u; t155_ < Length(t154_); ++t155_) {
Value v_Dz = ElementAt(t154_, t155_);
CallMethod(v_A, K_Cylinder, {MakeArray({Add(v_From, Value(0.3)), Sub(Get(v_S, K_CeilingY), Value(0.42)), Mul(v_Side, (Sub(v_W, v_Dz)))}), MakeArray({Sub(v_To, Value(0.3)), Sub(Get(v_S, K_CeilingY), Value(0.42)), Mul(v_Side, (Sub(v_W, v_Dz)))}), Value(0.009), Value(6.0)});
}
}
}
}
}
}
{
Value v_X = Add(v_From, Value(0.9));
for (; Lt(v_X, Sub(v_To, Value(0.6))); (v_X = Add(P2{v_X, Value(1.95)}))) {
{
Value t156_ = Iter(MakeArray({Neg(Value(1.0)), Value(1.0)}));
for (size_t t157_ = 0u; t157_ < Length(t156_); ++t157_) {
Value v_Side = ElementAt(t156_, t157_);
CallMethod(v_A, K_Cylinder, {MakeArray({v_X, v_Y, Mul(v_Side, Value(0.42))}), MakeArray({v_X, Get(v_S, K_CeilingY), Mul(v_Side, Value(0.42))}), Value(0.017), Value(8.0)});
}
}
}
}
Set(v_A, K_Finish, Get(g_Finishes, K_LampStrip));
if (SEq(Get(v_S, K_Era), S_32)) {
{
Value v_X = Add(v_From, Value(1.0));
for (; Lt(v_X, Sub(v_To, Value(0.6))); (v_X = Add(P2{v_X, Value(1.9)}))) {
CallMethod(v_A, K_Dome, {v_X, Sub(Get(v_S, K_CeilingY), Value(0.03)), Value(0.0), Value(0.1), Value(0.11), Value(0.0), Neg(Value(1.0)), Value(0.0), Value(14.0), Value(4.0)});
}
}
} else {
{
Value t158_ = Iter(MakeArray({Neg(Value(1.0)), Value(1.0)}));
for (size_t t159_ = 0u; t159_ < Length(t158_); ++t159_) {
Value v_Side = ElementAt(t158_, t159_);
CallMethod(v_A, K_Box, {Div((Add(v_From, v_To)), Value(2.0)), Sub(Get(v_S, K_CeilingY), Value(0.03)), Mul(v_Side, Value(0.45)), Sub(Sub(v_To, v_From), Value(0.8)), Value(0.03), Value(0.11), Value(0.0)});
}
}
}
if (Truthy(CallMethod(v_Stream, K_Chance, {Value(0.5)}))) {
{
Set(v_A, K_Finish, Get(g_Finishes, K_DisplayAmber));
CallMethod(v_A, K_Box, {v_Mid, Sub(Get(v_S, K_CeilingY), Value(0.12)), Value(0.0), Value(0.03), Value(0.11), Value(0.7), Value(0.0)});
}
}
return Value();
}

static Value F_FillWindows(const Value& This, Args A_)
{
Value v_G = A_[0];
Value v_Low = A_[1];
Value v_High = A_[2];
Value v_Room = Sub(v_High, v_Low);
Value v_Count = Math_floor({Div((Sub(Add(v_Room, Get(v_G, K_WindowPitch)), Get(v_G, K_WindowWidth))), Get(v_G, K_WindowPitch))});
Value v_Mid = Div((Add(v_Low, v_High)), Value(2.0));
return Array_from({MakeObject({{K_length, Math_max({Value(0.0), v_Count})}}), MakeFn([=](const Value& Self_, Args A_) mutable -> Value {
Value v__ = A_[0];
Value v_I = A_[1];
return Add(v_Mid, Mul((Sub(v_I, Div((Sub(v_Count, Value(1.0))), Value(2.0)))), Get(v_G, K_WindowPitch)));
return Value();
})});
return Value();
}

static Value F_PassengerBody(const Value& This, Args A_)
{
Value v_G = A_[0];
Value v_O = A_[1];
Value v_HalfWidth = Div(Get(v_G, K_Width), Value(2.0));
Value v_FrontX = Sub(Div(Get(v_O, K_Length), Value(2.0)), Get(Get(v_O, K_Front), K_Reach));
Value v_RearX = Add(Div(Neg(Get(v_O, K_Length)), Value(2.0)), Get(Get(v_O, K_Rear), K_Reach));
Value v_Apertures = MakeArray(Args());
Value v_Trim = MakeObject({{K_Reach, (SEq(Get(v_G, K_Era), S_30) ? Value(Value(0.02)) : Value(Value(0.034)))}, {K_Height, (SEq(Get(v_G, K_Era), S_30) ? Value(Value(0.004)) : Value(Value(0.011)))}, {K_Finish, Get(v_G, K_Trim)}});
Value v_DoorLow = ((SEq(Get(v_G, K_Era), S_30) || Truthy(Get(v_O, K_Skirted))) ? Value(Math_max({Add(Get(v_G, K_SillY), Value(0.1)), Sub(Get(v_G, K_FloorY), Value(0.03))})) : Value(Add(Get(v_G, K_SillY), Value(0.13))));
Value v_DoorHigh = Math_min({Sub(Get(v_G, K_CantrailY), Value(0.06)), Add(Get(v_G, K_FloorY), Value(2.02))});
Value v_Blocked = CallMethod(Get(v_O, K_Doors), K_map, {MakeFn([=](const Value& Self_, Args A_) mutable -> Value {
Value v_D = A_[0];
return MakeArray({Sub(Sub(Get(v_D, K_X), Div(Get(v_D, K_Width), Value(2.0))), Value(0.17)), Add(Add(Get(v_D, K_X), Div(Get(v_D, K_Width), Value(2.0))), Value(0.17))});
return Value();
})});
Value v_CabMargin = Value(1.15);
if (Truthy(Get(v_O, K_CabFront))) {
CallMethod(v_Blocked, K_push, {MakeArray({Sub(v_FrontX, v_CabMargin), Add(v_FrontX, Value(9.0))})});
}
if (Truthy(Get(v_O, K_CabRear))) {
CallMethod(v_Blocked, K_push, {MakeArray({Sub(v_RearX, Value(9.0)), Add(v_RearX, v_CabMargin)})});
}
CallMethod(v_Blocked, K_sort, {MakeFn([=](const Value& Self_, Args A_) mutable -> Value {
Value v_A = A_[0];
Value v_B = A_[1];
return Sub(GetIndex(v_A, Value(0.0)), GetIndex(v_B, Value(0.0)));
return Value();
})});
Value v_Rooms = MakeArray(Args());
Value v_Cursor = Add(v_RearX, Value(0.32));
{
Value t160_ = Iter(v_Blocked);
for (size_t t161_ = 0u; t161_ < Length(t160_); ++t161_) {
Value t162_ = ElementAt(t160_, t161_);
Value v_Low = GetIndex(t162_, Value(0.0));
Value v_High = GetIndex(t162_, Value(1.0));
{
if (Gt(v_Low, v_Cursor)) {
CallMethod(v_Rooms, K_push, {MakeArray({v_Cursor, Math_min({v_Low, Sub(v_FrontX, Value(0.32))})})});
}
(v_Cursor = Math_max({v_Cursor, v_High}));
}
}
}
if (Lt(v_Cursor, Sub(v_FrontX, Value(0.32)))) {
CallMethod(v_Rooms, K_push, {MakeArray({v_Cursor, Sub(v_FrontX, Value(0.32))})});
}
{
Value t163_ = Iter(MakeArray({S_36, S_37}));
for (size_t t164_ = 0u; t164_ < Length(t163_); ++t164_) {
Value v_Plane = ElementAt(t163_, t164_);
{
{
Value t165_ = Iter(Get(v_O, K_Doors));
for (size_t t166_ = 0u; t166_ < Length(t165_); ++t166_) {
Value v_D = ElementAt(t165_, t166_);
{
Value v_Wide = Value(Gt(Get(v_D, K_Width), Value(1.05)));
Value v_GlassLow = (SEq(Get(v_G, K_Era), S_30) ? Value(Add(v_DoorLow, Value(0.3))) : Value(Get(v_G, K_WindowLow)));
Value v_GlassHigh = Math_min({Sub(v_DoorHigh, Value(0.12)), (SEq(Get(v_G, K_Era), S_30) ? Value(Sub(v_DoorHigh, Value(0.14))) : Value(Get(v_G, K_WindowHigh)))});
Value v_Panes = (Truthy(v_Wide) ? Value(MakeArray({Neg(Value(0.25)), Value(0.25)})) : Value(MakeArray({Value(0.0)})));
CallMethod(v_Apertures, K_push, {MakeObject({{K_Plane, v_Plane}, {K_Pane, S_38}, {K_U, Get(v_D, K_X)}, {K_V, Div((Add(v_DoorLow, v_DoorHigh)), Value(2.0))}, {K_HalfU, Div(Get(v_D, K_Width), Value(2.0))}, {K_HalfV, Div((Sub(v_DoorHigh, v_DoorLow)), Value(2.0))}, {K_Radius, (SEq(Get(v_G, K_Era), S_30) ? Value(Value(0.11)) : Value(Value(0.06)))}, {K_Depth, (SEq(Get(v_G, K_Era), S_30) ? Value(Value(0.022)) : Value(Value(0.05)))}, {K_Trim, MakeObject({{K_Reach, Value(0.024)}, {K_Height, Value(0.006)}, {K_Finish, Get(g_Finishes, K_Rubber)}})}, {K_Nested, CallMethod(v_Panes, K_map, {MakeFn([=](const Value& Self_, Args A_) mutable -> Value {
Value v_Share = A_[0];
return (MakeObject({{K_Plane, v_Plane}, {K_Pane, S_39}, {K_U, Add(Get(v_D, K_X), Mul(v_Share, Get(v_D, K_Width)))}, {K_V, Div((Add(v_GlassLow, v_GlassHigh)), Value(2.0))}, {K_HalfU, Sub(((Truthy(v_Wide) ? Value(Mul(Get(v_D, K_Width), Value(0.25))) : Value(Div(Get(v_D, K_Width), Value(2.0))))), Value(0.11))}, {K_HalfV, Div((Sub(v_GlassHigh, v_GlassLow)), Value(2.0))}, {K_Radius, Value(0.08)}, {K_Depth, Value(0.008)}, {K_Trim, MakeObject({{K_Reach, Value(0.022)}, {K_Height, Value(0.005)}, {K_Finish, Get(g_Finishes, K_Rubber)}})}}));
return Value();
})})}})});
}
}
}
{
Value t167_ = Iter(v_Rooms);
for (size_t t168_ = 0u; t168_ < Length(t167_); ++t168_) {
Value t169_ = ElementAt(t167_, t168_);
Value v_Low = GetIndex(t169_, Value(0.0));
Value v_High = GetIndex(t169_, Value(1.0));
{
{
Value t170_ = Iter(F_FillWindows(Value(), {v_G, v_Low, v_High}));
for (size_t t171_ = 0u; t171_ < Length(t170_); ++t171_) {
Value v_X = ElementAt(t170_, t171_);
{
Value v_Rows = MakeArray(SpreadList({{MakeArray({Get(v_G, K_WindowLow), Get(v_G, K_WindowHigh)}), false}, {(Truthy(Get(v_G, K_UpperWindows)) ? Value(MakeArray({MakeArray({Get(Get(v_G, K_UpperWindows), K_Low), Get(Get(v_G, K_UpperWindows), K_High)})})) : Value(MakeArray(Args()))), true}}));
{
Value t172_ = Iter(v_Rows);
for (size_t t173_ = 0u; t173_ < Length(t172_); ++t173_) {
Value t174_ = ElementAt(t172_, t173_);
Value v_Bottom = GetIndex(t174_, Value(0.0));
Value v_Top = GetIndex(t174_, Value(1.0));
{
CallMethod(v_Apertures, K_push, {MakeObject({{K_Plane, v_Plane}, {K_Pane, S_39}, {K_U, v_X}, {K_V, Div((Add(v_Bottom, v_Top)), Value(2.0))}, {K_HalfU, Div(Get(v_G, K_WindowWidth), Value(2.0))}, {K_HalfV, Div((Sub(v_Top, v_Bottom)), Value(2.0))}, {K_Radius, Get(v_G, K_WindowRadius)}, {K_Depth, (SEq(Get(v_G, K_Era), S_30) ? Value(Value(0.006)) : Value(Value(0.036)))}, {K_Arch, Get(v_G, K_WindowArch)}, {K_Skew, Get(v_G, K_WindowSkew)}, {K_Trim, v_Trim}})});
}
}
}
if (((Truthy(Get(v_G, K_Clerestory)) && Gt(v_X, Add(v_RearX, Value(1.0)))) && Lt(v_X, Sub(v_FrontX, Value(1.0))))) {
{
Value v_DeckLow = Add(Sub(Get(v_G, K_RoofY), Get(Get(v_G, K_Clerestory), K_Height)), Value(0.1));
{
Value t175_ = Iter(MakeArray({Neg(Value(0.24)), Value(0.24)}));
for (size_t t176_ = 0u; t176_ < Length(t175_); ++t176_) {
Value v_Off = ElementAt(t175_, t176_);
CallMethod(v_Apertures, K_push, {MakeObject({{K_Plane, v_Plane}, {K_Pane, S_39}, {K_U, Add(v_X, v_Off)}, {K_V, Add(v_DeckLow, Div((Sub(Sub(Get(v_G, K_RoofY), Value(0.2)), v_DeckLow)), Value(2.0)))}, {K_HalfU, Value(0.17)}, {K_HalfV, Math_max({Value(0.05), Div((Sub(Sub(Get(v_G, K_RoofY), Value(0.2)), v_DeckLow)), Value(2.0))})}, {K_Radius, Value(0.02)}, {K_Depth, Value(0.02)}})});
}
}
}
}
}
}
}
}
}
}
if (Truthy(Get(v_O, K_Skirted))) {
{
Value t177_ = Iter(Get(v_O, K_BogieX));
for (size_t t178_ = 0u; t178_ < Length(t177_); ++t178_) {
Value v_X = ElementAt(t177_, t178_);
{
Value v_Rise = (Lt(Get(v_G, K_SillY), Value(0.3)) ? Value(Value(0.62)) : Value(Value(0.94)));
CallMethod(v_Apertures, K_push, {MakeObject({{K_Plane, v_Plane}, {K_Pane, S_40}, {K_U, v_X}, {K_V, Sub(Div((Add(v_Rise, Get(v_G, K_SillY))), Value(2.0)), Value(0.1))}, {K_HalfU, (Lt(Get(v_G, K_SillY), Value(0.3)) ? Value(Value(1.32)) : Value(Value(1.86)))}, {K_HalfV, Add(Div((Sub(v_Rise, Get(v_G, K_SillY))), Value(2.0)), Value(0.1))}, {K_Radius, Value(0.16)}, {K_Depth, Value(0.02)}})});
}
}
}
}
{
Value t179_ = Iter(MakeArray({MakeArray({Get(v_O, K_CabFront), Sub(v_FrontX, Value(0.58))}), MakeArray({Get(v_O, K_CabRear), Add(v_RearX, Value(0.58))})}));
for (size_t t180_ = 0u; t180_ < Length(t179_); ++t180_) {
Value t181_ = ElementAt(t179_, t180_);
Value v_Active = GetIndex(t181_, Value(0.0));
Value v_X = GetIndex(t181_, Value(1.0));
{
if ((!Truthy(v_Active) || Truthy(CallMethod(Get(v_O, K_Doors), K_some, {MakeFn([=](const Value& Self_, Args A_) mutable -> Value {
Value v_D = A_[0];
return Value(Lt(P2{Math_abs({Sub(Get(v_D, K_X), v_X)}), Add(Div(Get(v_D, K_Width), Value(2.0)), Value(0.45))}));
return Value();
})})))) {
continue;
}
CallMethod(v_Apertures, K_push, {MakeObject({{K_Plane, v_Plane}, {K_Pane, S_39}, {K_U, v_X}, {K_V, Add(Div((Add(Get(Get(v_O, K_Windshield), K_Low), Get(Get(v_O, K_Windshield), K_High))), Value(2.0)), Value(0.04))}, {K_HalfU, Value(0.33)}, {K_HalfV, Math_min({Value(0.42), Sub(Div((Sub(Get(Get(v_O, K_Windshield), K_High), Get(Get(v_O, K_Windshield), K_Low))), Value(2.0)), Value(0.04))})}, {K_Radius, Value(0.09)}, {K_Depth, Value(0.01)}, {K_Trim, ([&]() -> Value { Value o_ = NewObject(); Assign(o_, v_Trim); Set(o_, K_Finish, Get(g_Finishes, K_Rubber)); return o_; }())}})});
}
}
}
}
}
}
{
Value t182_ = Iter(MakeArray({MakeArray({Get(v_O, K_CabFront), Get(v_O, K_OpenFront), S_41, Get(v_O, K_Front)}), MakeArray({Get(v_O, K_CabRear), Get(v_O, K_OpenRear), S_42, Get(v_O, K_Rear)})}));
for (size_t t183_ = 0u; t183_ < Length(t182_); ++t183_) {
Value t184_ = ElementAt(t182_, t183_);
Value v_Cab = GetIndex(t184_, Value(0.0));
Value v_Open = GetIndex(t184_, Value(1.0));
Value v_Plane = GetIndex(t184_, Value(2.0));
Value v_End = GetIndex(t184_, Value(3.0));
{
if (Truthy(v_Cab)) {
{
Value v_W = Get(v_O, K_Windshield);
Value v_Half = Sub(v_HalfWidth, Get(v_W, K_Margin));
Value v_Trimmed = MakeObject({{K_Reach, Value(0.03)}, {K_Height, Value(0.007)}, {K_Finish, Get(g_Finishes, K_Rubber)}});
{
Value v_K = Value(0.0);
for (; Lt(v_K, Get(v_W, K_Split)); PostAdd(v_K, 1.0)) {
{
Value v_Share = Div(Mul(v_Half, Value(2.0)), Get(v_W, K_Split));
CallMethod(v_Apertures, K_push, {MakeObject({{K_Plane, v_Plane}, {K_Pane, S_39}, {K_U, Add(Neg(v_Half), Mul(v_Share, (Add(v_K, Value(0.5)))))}, {K_V, Div((Add(Get(v_W, K_Low), Get(v_W, K_High))), Value(2.0))}, {K_HalfU, Sub(Div(v_Share, Value(2.0)), ((Gt(Get(v_W, K_Split), Value(1.0)) ? Value(Value(0.035)) : Value(Value(0.0)))))}, {K_HalfV, Div((Sub(Get(v_W, K_High), Get(v_W, K_Low))), Value(2.0))}, {K_Radius, Value(0.1)}, {K_Depth, Value(0.008)}, {K_Taper, (SEq(Get(v_W, K_Split), Value(1.0)) ? Value(Get(v_W, K_Taper)) : Value(Value(0.0)))}, {K_Trim, v_Trimmed}})});
}
}
}
}
} else {
if (Truthy(v_Open)) {
{
CallMethod(v_Apertures, K_push, {MakeObject({{K_Plane, v_Plane}, {K_Pane, S_40}, {K_U, Value(0.0)}, {K_V, Add(Get(v_G, K_FloorY), Value(0.98))}, {K_HalfU, Sub(v_HalfWidth, Value(0.28))}, {K_HalfV, Value(0.96)}, {K_Radius, Value(0.16)}, {K_Depth, Value(0.03)}, {K_Trim, MakeObject({{K_Reach, Value(0.05)}, {K_Height, Value(0.02)}, {K_Finish, Get(g_Finishes, K_Rubber)}})}})});
}
} else {
if (!SEq(Get(v_End, K_Style), S_43)) {
{
CallMethod(v_Apertures, K_push, {MakeObject({{K_Plane, v_Plane}, {K_Pane, S_38}, {K_U, Value(0.0)}, {K_V, Add(Get(v_G, K_FloorY), Value(1.0))}, {K_HalfU, Value(0.42)}, {K_HalfV, Value(0.98)}, {K_Radius, Value(0.07)}, {K_Depth, Value(0.04)}, {K_Trim, MakeObject({{K_Reach, Value(0.04)}, {K_Height, Value(0.016)}, {K_Finish, Get(g_Finishes, K_PaintedSteel)}})}, {K_Nested, MakeArray({MakeObject({{K_Plane, v_Plane}, {K_Pane, S_39}, {K_U, Value(0.0)}, {K_V, Add(Get(v_G, K_FloorY), Value(1.42))}, {K_HalfU, Value(0.24)}, {K_HalfV, Value(0.36)}, {K_Radius, Value(0.06)}, {K_Depth, Value(0.01)}, {K_Trim, MakeObject({{K_Reach, Value(0.02)}, {K_Height, Value(0.005)}, {K_Finish, Get(g_Finishes, K_Rubber)}})}})})}})});
}
} else {
{
{
Value t185_ = Iter(MakeArray({Neg(Value(0.92)), Value(0.0), Value(0.92)}));
for (size_t t186_ = 0u; t186_ < Length(t185_); ++t186_) {
Value v_U = ElementAt(t185_, t186_);
CallMethod(v_Apertures, K_push, {MakeObject({{K_Plane, v_Plane}, {K_Pane, S_39}, {K_U, v_U}, {K_V, Div((Add(Get(v_G, K_WindowLow), Get(v_G, K_WindowHigh))), Value(2.0))}, {K_HalfU, Value(0.36)}, {K_HalfV, Div((Sub(Get(v_G, K_WindowHigh), Get(v_G, K_WindowLow))), Value(2.0))}, {K_Radius, Value(0.1)}, {K_Depth, Value(0.02)}, {K_Trim, v_Trim}})});
}
}
}
}
}
}
}
}
}
Value v_Hull = MakeObject({{K_CentreX, Div((Add(v_FrontX, v_RearX)), Value(2.0))}, {K_Length, Sub(v_FrontX, v_RearX)}, {K_Section, MakeObject({{K_Category, S_44}, {K_Width, Get(v_G, K_Width)}, {K_FloorY, Get(v_G, K_SillY)}, {K_RoofY, Get(v_G, K_RoofY)}, {K_SillInset, Get(v_G, K_SillInset)}, {K_SillRadius, Value(0.07)}, {K_CantInset, Get(v_G, K_CantInset)}, {K_CantrailY, Get(v_G, K_CantrailY)}, {K_RoofExponent, Get(v_G, K_RoofExponent)}, {K_Clerestory, Get(v_G, K_Clerestory)}})}, {K_Front, Get(v_O, K_Front)}, {K_Rear, Get(v_O, K_Rear)}, {K_Apertures, v_Apertures}, {K_Reliefs, CallMethod(v_G, K_Reliefs, {v_RearX, v_FrontX})}, {K_SkinFinish, Get(g_Finishes, K_Paint)}, {K_LinerFinish, (SEq(Get(v_G, K_Era), S_32) ? Value(Get(g_Finishes, K_InteriorTimber)) : Value(Get(g_Finishes, K_InteriorPanel)))}, {K_Thickness, Get(v_G, K_Thickness)}, {K_RibPitch, Value(0.62)}, {K_GlassLoss, Value(0.0)}});
return MakeObject({{K_Label, Get(v_O, K_Label)}, {K_Length, Get(v_O, K_Length)}, {K_HalfWidth, v_HalfWidth}, {K_SillY, Get(v_G, K_SillY)}, {K_RoofY, Get(v_G, K_RoofY)}, {K_Hulls, MakeArray({v_Hull})}, {K_RunningGear, CallMethod(Get(v_O, K_BogieX), K_map, {MakeFn([=](const Value& Self_, Args A_) mutable -> Value {
Value v_X = A_[0];
return (MakeObject({{K_X, v_X}, {K_Name, Get(v_O, K_Bogie)}}));
return Value();
})})}, {K_AnchorX, ([&]() -> Value { Value l_ = Get(v_O, K_AnchorX); if (!IsNullish(l_)) return l_; return MakeArray({Math_max(SpreadList({{Get(v_O, K_BogieX), true}})), Math_min(SpreadList({{Get(v_O, K_BogieX), true}}))}); }())}, {K_Couplings, Get(v_O, K_Couplings)}, {K_Gangway, MakeObject({{K_Name, Get(v_O, K_Gangway)}, {K_Width, ((Truthy(Get(v_O, K_OpenFront)) || Truthy(Get(v_O, K_OpenRear))) ? Value(Sub(Get(v_G, K_Width), Value(0.34))) : Value(Value(1.5)))}, {K_FloorY, Sub(Get(v_G, K_FloorY), Value(0.06))}, {K_RoofY, Add(Get(v_G, K_FloorY), Value(2.14))}})}, {K_Lettering, Get(v_O, K_Lettering)}, {K_WireContact, ([&]() -> Value { Value l_ = Get(v_O, K_WireContact); if (!IsNullish(l_)) return l_; return Value(false); }())}, {K_Fit, MakeFn([=](const Value& This, Args A_) mutable -> Value {
Value v_Solid = A_[0];
Value v_Glass = A_[1];
Value v_Hulls = A_[2];
Value v_Stream = A_[3];
Value v_Surface = GetIndex(v_Hulls, Value(0.0));
Value v_Vestibules = CallMethod(Get(v_O, K_Doors), K_map, {MakeFn([=](const Value& Self_, Args A_) mutable -> Value {
Value v_D = A_[0];
return MakeArray({Sub(Sub(Get(v_D, K_X), Div(Get(v_D, K_Width), Value(2.0))), Value(0.1)), Add(Add(Get(v_D, K_X), Div(Get(v_D, K_Width), Value(2.0))), Value(0.1))});
return Value();
})});
Value v_InnerFrom = Add(v_RearX, ((Truthy(Get(v_O, K_CabRear)) ? Value(Value(1.25)) : Value(Value(0.12)))));
Value v_InnerTo = Sub(v_FrontX, ((Truthy(Get(v_O, K_CabFront)) ? Value(Value(1.25)) : Value(Value(0.12)))));
Value v_Decks = (Truthy(Get(v_G, K_UpperWindows)) ? Value(MakeArray({MakeArray({Get(v_G, K_FloorY), Add(Get(v_G, K_FloorY), Value(1.95))}), MakeArray({Add(Get(v_G, K_FloorY), Value(1.99)), Sub(Get(v_G, K_RoofY), Value(0.14))})})) : Value(MakeArray({MakeArray({Get(v_G, K_FloorY), Math_min({Add(Get(v_G, K_CantrailY), Value(0.16)), Sub(Sub(Get(v_G, K_RoofY), Value(0.12)), (([&]() -> Value { Value l_ = GetQ(Get(v_G, K_Clerestory), K_Height); if (!IsNullish(l_)) return l_; return Value(0.0); }())))})})})));
{
Value t187_ = Iter(v_Decks);
for (size_t t188_ = 0u; t188_ < Length(t187_); ++t188_) {
Value t189_ = ElementAt(t187_, t188_);
Value v_Low = GetIndex(t189_, Value(0.0));
Value v_High = GetIndex(t189_, Value(1.0));
{
F_ConstructInterior(Value(), {v_Solid, MakeObject({{K_From, v_InnerFrom}, {K_To, v_InnerTo}, {K_FloorY, v_Low}, {K_CeilingY, v_High}, {K_HalfWidth, Sub(Sub(v_HalfWidth, Get(v_G, K_Thickness)), Value(0.05))}, {K_Layout, Get(v_O, K_Layout)}, {K_Era, Get(v_G, K_Era)}, {K_Seat, Get(v_G, K_Seat)}, {K_Avoid, (Gt(v_Low, Add(Get(v_G, K_FloorY), Value(1.0))) ? Value(MakeArray(Args())) : Value(v_Vestibules))}}), CallMethod(v_Stream, K_Branch, {Concat({S_45, v_Low, S_46})})});
}
}
}
Value v_Gear = CallMethod(MakeArray(SpreadList({{Get(v_O, K_BogieX), true}})), K_sort, {MakeFn([=](const Value& Self_, Args A_) mutable -> Value {
Value v_A = A_[0];
Value v_B = A_[1];
return Sub(v_A, v_B);
return Value();
})});
Value v_Clear = MakeArray(Args());
Value v_Edge = Add(v_RearX, Value(0.3));
Value v_Fitted = GetIndex(g_BogieDefinitions, Get(v_O, K_Bogie));
Value v_Sweep = Math_max({Value(1.85), Add(P2{Add(P2{Math_max(SpreadList({{CallMethod(Get(v_Fitted, K_Axles), K_map, {MakeFn([=](const Value& Self_, Args A_) mutable -> Value {
Value v_Axle = A_[0];
return Math_abs({v_Axle});
return Value();
})}), true}})), Get(v_Fitted, K_Radius)}), Value(0.1)})});
{
Value t190_ = Iter(v_Gear);
for (size_t t191_ = 0u; t191_ < Length(t190_); ++t191_) {
Value v_X = ElementAt(t190_, t191_);
{
CallMethod(v_Clear, K_push, {MakeArray({v_Edge, Sub(v_X, v_Sweep)})});
(v_Edge = Add(v_X, v_Sweep));
}
}
}
CallMethod(v_Clear, K_push, {MakeArray({v_Edge, Sub(v_FrontX, Value(0.3))})});
if (Gt(Get(v_G, K_SillY), Value(0.35))) {
{
F_ConstructUnderframe(Value(), {v_Solid, MakeObject({{K_Length, Sub(v_FrontX, v_RearX)}, {K_HalfWidth, v_HalfWidth}, {K_SillY, (Truthy(Get(v_O, K_Skirted)) ? Value(Add(Get(v_G, K_SillY), Value(0.36))) : Value(Get(v_G, K_SillY)))}, {K_Era, Get(v_G, K_Era)}, {K_ClearSpans, CallMethod(v_Clear, K_filter, {MakeFn([=](const Value& Self_, Args A_) mutable -> Value {
Value t192_ = A_[0];
Value v_Low = GetIndex(t192_, Value(0.0));
Value v_High = GetIndex(t192_, Value(1.0));
return Value(Gt(Sub(v_High, v_Low), Value(1.2)));
return Value();
})})}, {K_TrussRods, ([&]() -> Value { Value l_ = Get(v_O, K_TrussRods); if (!IsNullish(l_)) return l_; return Value(false); }())}}), CallMethod(v_Stream, K_Branch, {S_47})});
}
}
{
Value t193_ = Iter(Get(v_O, K_Doors));
for (size_t t194_ = 0u; t194_ < Length(t193_); ++t194_) {
Value v_D = ElementAt(t193_, t194_);
{
{
Value t195_ = Iter(MakeArray({Neg(Value(1.0)), Value(1.0)}));
for (size_t t196_ = 0u; t196_ < Length(t195_); ++t196_) {
Value v_Side = ElementAt(t195_, t196_);
{
Value v_Z = Mul(P2{v_Side, (Mul(P2{GetIndex(P2{CallMethod(v_Surface, K_SidePoint, {Get(v_D, K_X), Add(Get(v_G, K_FloorY), Value(1.0)), v_Side}), Value(2.0)}), v_Side}))});
if (Gt(Get(v_G, K_SillY), Value(0.7))) {
F_ConstructSteps(Value(), {v_Solid, Get(v_D, K_X), Get(v_G, K_SillY), v_HalfWidth, v_Side, Mul(Get(v_D, K_Width), Value(0.92)), Value(2.0)});
}
if (!SEq(Get(v_G, K_Era), S_30)) {
{
Value t197_ = Iter(MakeArray({Neg(Value(1.0)), Value(1.0)}));
for (size_t t198_ = 0u; t198_ < Length(t197_); ++t198_) {
Value v_E = ElementAt(t197_, t198_);
F_VerticalGrab(Value(), {v_Solid, Add(Get(v_D, K_X), Mul(v_E, (Add(Div(Get(v_D, K_Width), Value(2.0)), Value(0.09))))), Add(Get(v_G, K_FloorY), Value(0.25)), Add(Get(v_G, K_FloorY), Value(1.25)), v_Z, v_Side, (SEq(Get(v_G, K_Era), S_32) ? Value(Get(g_Finishes, K_Brass)) : Value(Get(g_Finishes, K_Stainless)))});
}
}
}
Set(v_Solid, K_Finish, Get(g_Finishes, K_Rubber));
if (Gt(Get(v_D, K_Width), Value(1.05))) {
CallMethod(v_Solid, K_Box, {Get(v_D, K_X), Div((Add(v_DoorLow, v_DoorHigh)), Value(2.0)), Sub(v_Z, Mul(v_Side, Value(0.018))), Value(0.03), Sub(Sub(v_DoorHigh, v_DoorLow), Value(0.03)), Value(0.022), Value(0.004)});
}
Set(v_Solid, K_Finish, Get(g_Finishes, K_Stainless));
if (Gt(Get(v_D, K_Width), Value(1.05))) {
{
Value t199_ = Iter(MakeArray({Neg(Value(1.0)), Value(1.0)}));
for (size_t t200_ = 0u; t200_ < Length(t199_); ++t200_) {
Value v_E = ElementAt(t199_, t200_);
CallMethod(v_Solid, K_Box, {Add(Get(v_D, K_X), Mul(v_E, Value(0.09))), Add(Get(v_G, K_FloorY), Value(0.95)), Sub(v_Z, Mul(v_Side, Value(0.006))), Value(0.028), Value(0.34), Value(0.024), Value(0.008)});
}
}
} else {
CallMethod(v_Solid, K_Cylinder, {MakeArray({Add(Get(v_D, K_X), Mul(Get(v_D, K_Width), Value(0.32))), Add(Get(v_G, K_FloorY), Value(0.92)), Sub(v_Z, Mul(v_Side, Value(0.02)))}), MakeArray({Add(Get(v_D, K_X), Mul(Get(v_D, K_Width), Value(0.2))), Add(Get(v_G, K_FloorY), Value(0.92)), Sub(v_Z, Mul(v_Side, Value(0.02)))}), Value(0.013), Value(8.0)});
}
}
}
}
}
}
}
{
Value t201_ = Iter(MakeArray({MakeArray({Get(v_O, K_CabFront), Value(1.0)}), MakeArray({Get(v_O, K_CabRear), Neg(Value(1.0))})}));
for (size_t t202_ = 0u; t202_ < Length(t201_); ++t202_) {
Value t203_ = ElementAt(t201_, t202_);
Value v_Cab = GetIndex(t203_, Value(0.0));
Value v_Direction = GetIndex(t203_, Value(1.0));
if (Truthy(v_Cab)) {
F_FitCab(Value(), {v_Solid, v_Surface, v_G, v_O, v_Direction, (Gt(v_Direction, Value(0.0)) ? Value(v_FrontX) : Value(v_RearX))});
}
}
}
CallMethodQ(v_O, K_Extra, {v_Solid, v_Glass, v_Surface, CallMethod(v_Stream, K_Branch, {S_48})});
return Value();
})}});
return Value();
}

static Value F_FitCab(const Value& This, Args A_)
{
Value v_A = A_[0];
Value v_Surface = A_[1];
Value v_G = A_[2];
Value v_O = A_[3];
Value v_D = A_[4];
Value v_EndX = A_[5];
Value v_HalfWidth = Div(Get(v_G, K_Width), Value(2.0));
Value v_Reach = Get(((Gt(v_D, Value(0.0)) ? Value(Get(v_O, K_Front)) : Value(Get(v_O, K_Rear)))), K_Reach);
Value v_Floor = Math_max({Get(v_G, K_FloorY), Add(Get(v_G, K_SillY), Value(0.25))});
Set(v_A, K_Finish, ([&]() -> Value { Value o_ = NewObject(); Assign(o_, Get(g_Finishes, K_BlackEnamel)); Set(o_, K_Occlusion, Value(0.4)); return o_; }()));
Value v_Desk = Add(P2{v_EndX, Mul(P2{v_D, Math_min({Value(0.2), Sub(Mul(v_Reach, Value(0.4)), Value(0.25))})})});
CallMethod(v_A, K_Box, {v_Desk, Sub(Get(Get(v_O, K_Windshield), K_Low), Value(0.12)), Value(0.0), Value(0.5), Value(0.12), Mul(v_HalfWidth, Value(1.5)), Value(0.03)});
CallMethod(v_A, K_Box, {Sub(v_Desk, Mul(v_D, Value(0.05))), Sub(Div((Add(v_Floor, Get(Get(v_O, K_Windshield), K_Low))), Value(2.0)), Value(0.1)), Value(0.0), Value(0.36), Math_max({Value(0.2), Sub(Sub(Get(Get(v_O, K_Windshield), K_Low), v_Floor), Value(0.1))}), Mul(v_HalfWidth, Value(1.3)), Value(0.03)});
Set(v_A, K_Finish, ([&]() -> Value { Value o_ = NewObject(); Assign(o_, Get(v_G, K_Seat)); Set(o_, K_Occlusion, Value(0.4)); return o_; }()));
CallMethod(v_A, K_Box, {Sub(v_Desk, Mul(v_D, Value(0.75))), Add(v_Floor, Value(0.5)), Value(0.1), Value(0.46), Value(0.12), Value(0.5), Value(0.05)});
CallMethod(v_A, K_Box, {Sub(v_Desk, Mul(v_D, Value(0.98))), Add(v_Floor, Value(0.92)), Value(0.1), Value(0.12), Value(0.78), Value(0.48), Value(0.05)});
Set(v_A, K_Finish, ([&]() -> Value { Value o_ = NewObject(); Assign(o_, Get(g_Finishes, K_InteriorPanel)); Set(o_, K_Occlusion, Value(0.3)); return o_; }()));
CallMethod(v_A, K_Box, {Sub(v_EndX, Mul(v_D, Value(1.2))), Div((Add(v_Floor, Get(v_G, K_CantrailY))), Value(2.0)), Value(0.0), Value(0.05), Add(Sub(Get(v_G, K_CantrailY), v_Floor), Value(0.1)), Sub(Sub(Mul(v_HalfWidth, Value(2.0)), Mul(Get(v_G, K_Thickness), Value(2.0))), Value(0.12))});
Value v_LampY = Math_max({Add(Get(v_G, K_SillY), Value(0.42)), Sub(Get(Get(v_O, K_Windshield), K_Low), ((SEq(Get(v_G, K_Era), S_30) ? Value(Value(0.42)) : Value(Value(0.5)))))});
Value v_Radius = (SEq(Get(v_G, K_Era), S_30) ? Value(Value(0.085)) : Value(Value(0.11)));
if (!SEq(Get(Get(v_O, K_Front), K_Style), S_49)) {
{
{
Value t204_ = Iter(MakeArray({Neg(Value(1.0)), Value(1.0)}));
for (size_t t205_ = 0u; t205_ < Length(t204_); ++t205_) {
Value v_Side = ElementAt(t204_, t205_);
{
Value v_Wide = Mul(v_Side, (Mul(v_HalfWidth, Value(0.66))));
Value v_White = CallMethod(v_Surface, K_FrontPoint, {v_Wide, v_LampY, v_D});
F_SurfaceLamp(Value(), {v_A, Get(v_White, K_Point), Get(v_White, K_Normal), v_Radius, Get(g_Finishes, K_LampWhite), (SEq(Get(v_G, K_Era), S_30) ? Value(Get(g_Finishes, K_BlackEnamel)) : Value(Get(g_Finishes, K_Chrome)))});
Value v_Red = CallMethod(v_Surface, K_FrontPoint, {Sub(v_Wide, Mul(Mul(v_Side, v_Radius), Value(2.7))), v_LampY, v_D});
F_SurfaceLamp(Value(), {v_A, Get(v_Red, K_Point), Get(v_Red, K_Normal), Mul(v_Radius, Value(0.72)), Get(g_Finishes, K_LampRed), Get(g_Finishes, K_BlackEnamel)});
}
}
}
}
} else {
{
Value v_Nose = CallMethod(v_Surface, K_FrontPoint, {Value(0.0), Add(Get(v_G, K_SillY), Mul((Sub(Get(v_G, K_RoofY), Get(v_G, K_SillY))), Value(0.5))), v_D});
F_Lamp(Value(), {v_A, MakeArray({Add(GetIndex(Get(v_Nose, K_Point), Value(0.0)), Mul(v_D, Value(0.03))), Add(Get(v_G, K_SillY), Mul((Sub(Get(v_G, K_RoofY), Get(v_G, K_SillY))), Value(0.5))), Value(0.0)}), v_D, Value(0.2), Get(g_Finishes, K_LampWhite), Get(g_Finishes, K_Chrome), Value(0.3)});
}
}
Value v_Panes = (SEq(Get(Get(v_O, K_Windshield), K_Split), Value(1.0)) ? Value(MakeArray({Neg(Value(0.3)), Value(0.3)})) : Value(MakeArray({Neg(Value(0.45)), Value(0.45)})));
{
Value t206_ = Iter(v_Panes);
for (size_t t207_ = 0u; t207_ < Length(t206_); ++t207_) {
Value v_Z = ElementAt(t206_, t207_);
{
Set(v_A, K_Finish, Get(g_Finishes, K_BlackEnamel));
Value v_Foot = Get(CallMethod(v_Surface, K_FrontPoint, {v_Z, Sub(Get(Get(v_O, K_Windshield), K_Low), Value(0.04)), v_D}), K_Point);
Value v_Tip = Get(CallMethod(v_Surface, K_FrontPoint, {Mul(v_Z, Value(0.35)), Add(Get(Get(v_O, K_Windshield), K_Low), Value(0.42)), v_D}), K_Point);
CallMethod(v_A, K_Cylinder, {MakeArray({Add(GetIndex(v_Foot, Value(0.0)), Mul(v_D, Value(0.03))), GetIndex(v_Foot, Value(1.0)), v_Z}), MakeArray({Add(GetIndex(v_Tip, Value(0.0)), Mul(v_D, Value(0.03))), GetIndex(v_Tip, Value(1.0)), Mul(v_Z, Value(0.35))}), Value(0.009), Value(6.0)});
CallMethod(v_A, K_Dome, {GetIndex(v_Foot, Value(0.0)), GetIndex(v_Foot, Value(1.0)), v_Z, Value(0.035), Value(0.04), v_D, Value(0.0), Value(0.0), Value(12.0), Value(3.0)});
}
}
}
if (!SEq(Get(v_G, K_Era), S_30)) {
{
Value t208_ = Iter(MakeArray({Neg(Value(1.0)), Value(1.0)}));
for (size_t t209_ = 0u; t209_ < Length(t208_); ++t209_) {
Value v_Side = ElementAt(t208_, t209_);
F_Handrail(Value(), {v_A, MakeArray({MakeArray({Add(v_EndX, Mul(v_D, Value(0.02))), Add(Get(v_G, K_FloorY), Value(0.3)), Mul(v_Side, (Add(v_HalfWidth, Value(0.0))))}), MakeArray({Add(v_EndX, Mul(v_D, Value(0.02))), Add(Get(v_G, K_FloorY), Value(0.34)), Mul(v_Side, (Add(v_HalfWidth, Value(0.06))))}), MakeArray({Add(v_EndX, Mul(v_D, Value(0.02))), Add(Get(v_G, K_FloorY), Value(1.2)), Mul(v_Side, (Add(v_HalfWidth, Value(0.06))))}), MakeArray({Add(v_EndX, Mul(v_D, Value(0.02))), Add(Get(v_G, K_FloorY), Value(1.24)), Mul(v_Side, v_HalfWidth)})}), Value(0.014)});
}
}
}
return Value();
}

static Value F_ScrambleSeed(const Value& This, Args A_)
{
Value v_Seed = A_[0];
Value v_H = UShr(v_Seed, Value(0.0));
(v_H = Math_imul({BitXor(v_H, UShr(v_H, Value(16.0))), Value(2246822507.0)}));
(v_H = Math_imul({BitXor(v_H, UShr(v_H, Value(13.0))), Value(3266489909.0)}));
return UShr((BitXor(v_H, UShr(v_H, Value(16.0)))), Value(0.0));
return Value();
}

static Value F_HashLabel(const Value& This, Args A_)
{
Value v_Label = A_[0];
Value v_H = Value(2166136261.0);
{
Value v_I = Value(0.0);
for (; Lt(v_I, Get(v_Label, K_length)); PostAdd(v_I, 1.0)) {
(v_H = Math_imul({BitXor(P2{v_H, CallMethod(v_Label, K_charCodeAt, {v_I})}), Value(16777619.0)}));
}
}
return UShr(v_H, Value(0.0));
return Value();
}

static Value F_LatticeHash(const Value& This, Args A_)
{
Value v_X = A_[0];
Value v_Y = A_[1];
Value v_Z = A_[2];
Value v_H = BitXor(P2{BitXor(P2{Math_imul({v_X, Value(374761393.0)}), Math_imul({v_Y, Value(668265263.0)})}), Math_imul({v_Z, Value(1440662683.0)})});
(v_H = Math_imul({BitXor(v_H, UShr(v_H, Value(13.0))), Value(1274126177.0)}));
return Div((UShr((BitXor(v_H, UShr(v_H, Value(16.0)))), Value(0.0))), Value(4294967296.0));
return Value();
}

static Value F_SmoothNoise3(const Value& This, Args A_)
{
Value v_X = A_[0];
Value v_Y = A_[1];
Value v_Z = A_[2];
Value v_Xi = Math_floor({v_X});
Value v_Yi = Math_floor({v_Y});
Value v_Zi = Math_floor({v_Z});
Value v_Fx = Sub(v_X, v_Xi);
Value v_Fy = Sub(v_Y, v_Yi);
Value v_Fz = Sub(v_Z, v_Zi);
Value v_Sx = Mul(Mul(v_Fx, v_Fx), (Sub(Value(3.0), Mul(Value(2.0), v_Fx))));
Value v_Sy = Mul(Mul(v_Fy, v_Fy), (Sub(Value(3.0), Mul(Value(2.0), v_Fy))));
Value v_Sz = Mul(Mul(v_Fz, v_Fz), (Sub(Value(3.0), Mul(Value(2.0), v_Fz))));
Value v_Row = MakeFn([=](const Value& Self_, Args A_) mutable -> Value {
Value v_Oy = A_[0];
Value v_Oz = A_[1];
return Add(P2{Mul(P2{F_LatticeHash(Value(), {v_Xi, Add(v_Yi, v_Oy), Add(v_Zi, v_Oz)}), (Sub(Value(1.0), v_Sx))}), Mul(P2{F_LatticeHash(Value(), {Add(v_Xi, Value(1.0)), Add(v_Yi, v_Oy), Add(v_Zi, v_Oz)}), v_Sx})});
return Value();
});
return Add(P2{Mul(P2{(Add(P2{Mul(P2{Call(v_Row, Value(), {Value(0.0), Value(0.0)}), (Sub(Value(1.0), v_Sy))}), Mul(P2{Call(v_Row, Value(), {Value(1.0), Value(0.0)}), v_Sy})})), (Sub(Value(1.0), v_Sz))}), Mul(P2{(Add(P2{Mul(P2{Call(v_Row, Value(), {Value(0.0), Value(1.0)}), (Sub(Value(1.0), v_Sy))}), Mul(P2{Call(v_Row, Value(), {Value(1.0), Value(1.0)}), v_Sy})})), v_Sz})});
return Value();
}

static Value F_ResolveVehicleNumber(const Value& This, Args A_)
{
Value v_Seed = A_[0];
Value v_Digits = CallMethod(MethodCall{CallMethod(MethodCall{F_ScrambleSeed(Value(), {UShr((BitXor(v_Seed, Value(1540483477.0))), Value(0.0))}), K_toString, Args()}), K_padStart, {Value(10.0), S_50}});
Value v_Sum = Value(0.0);
{
Value v_I = Value(0.0);
for (; Lt(v_I, Value(10.0)); PostAdd(v_I, 1.0)) {
{
Value v_Doubled = Mul(P2{Value(ToNum(GetIndex(v_Digits, v_I))), ((SEq(Mod(v_I, Value(2.0)), Value(0.0)) ? Value(Value(2.0)) : Value(Value(1.0))))});
(v_Sum = Add(P2{v_Sum, (Gt(v_Doubled, Value(9.0)) ? Value(Sub(v_Doubled, Value(9.0))) : Value(v_Doubled))}));
}
}
}
Value v_Check = Mod((Sub(Value(10.0), Mod(v_Sum, Value(10.0)))), Value(10.0));
return Concat({S_46, CallMethod(v_Digits, K_slice, {Value(0.0), Value(2.0)}), S_51, CallMethod(v_Digits, K_slice, {Value(2.0), Value(4.0)}), S_51, CallMethod(v_Digits, K_slice, {Value(4.0), Value(7.0)}), S_51, CallMethod(v_Digits, K_slice, {Value(7.0)}), S_52, v_Check, S_46});
return Value();
}

static Value F_ResolveSteamDesign(const Value& This, Args A_)
{
Value v_S = A_[0];
Value v_Express2 = A_[1];
Value v_Pilot = CallMethod(v_S, K_Chance, {Value(0.5)});
return MakeObject({{K_Drivers, (Truthy(v_Express2) ? Value(CallMethod(v_S, K_Choose, {MakeArray({Value(3.0), Value(3.0), Value(4.0)})})) : Value(CallMethod(v_S, K_Choose, {MakeArray({Value(4.0), Value(4.0), Value(5.0)})})))}, {K_Radius, (Truthy(v_Express2) ? Value(CallMethod(v_S, K_Range, {Value(0.9), Value(1.0)})) : Value(CallMethod(v_S, K_Range, {Value(0.66), Value(0.76)})))}, {K_PilotAxles, (Truthy(v_Express2) ? Value(Value(2.0)) : Value(Value(1.0)))}, {K_TrailingAxles, (Truthy(v_Express2) ? Value(CallMethod(v_S, K_Choose, {MakeArray({Value(1.0), Value(1.0), Value(2.0)})})) : Value(CallMethod(v_S, K_Choose, {MakeArray({Value(0.0), Value(1.0)})})))}, {K_BoilerRadius, CallMethod(v_S, K_Range, {Value(0.88), Value(1.06)})}, {K_BoilerY, CallMethod(v_S, K_Range, {Value(2.78), Value(3.0)})}, {K_Deflectors, ([&]() -> Value { Value l_ = Value(!Truthy(v_Pilot)); if (!Truthy(l_)) return l_; return CallMethod(v_S, K_Chance, {Value(0.7)}); }())}, {K_Pilot, v_Pilot}, {K_Painted, CallMethod(v_S, K_Chance, {(Truthy(v_Express2) ? Value(Value(0.7)) : Value(Value(0.3)))})}, {K_Domes, CallMethod(v_S, K_Integer, {Value(1.0), Value(3.0)})}, {K_TenderLength, CallMethod(v_S, K_Range, {Value(7.6), Value(9.6)})}, {K_TenderBogie, CallMethod(v_S, K_Choose, {MakeArray({S_53, S_54, S_55})})}, {K_Coupling, (Truthy(v_Pilot) ? Value(S_56) : Value(S_57))}});
return Value();
}

static Value F_ConstructSpokedWheelSet(const Value& This, Args A_)
{
Value v_R = A_[0];
Value v_Crank = A_[1];
Value v_Heavy = A_[2];
Value v_A = New(g_SurfaceAccumulator, Args());
Set(v_A, K_Finish, Get(g_Finishes, K_DarkSteel));
CallMethod(v_A, K_Cylinder, {MakeArray({Value(0.0), Value(0.0), Neg(Value(0.86))}), MakeArray({Value(0.0), Value(0.0), Value(0.86)}), Value(0.1), Value(20.0)});
{
Value t210_ = Iter(MakeArray({Neg(Value(1.0)), Value(1.0)}));
for (size_t t211_ = 0u; t211_ < Length(t210_); ++t211_) {
Value v_S = ElementAt(t210_, t211_);
{
Value v_Phase = (Gt(v_S, Value(0.0)) ? Value(Value(0.0)) : Value(Div(Value(3.141592653589793), Value(2.0))));
Set(v_A, K_Finish, Get(g_Finishes, K_WheelTread));
CallMethod(v_A, K_Lathe, {CallMethod(MakeArray({MakeArray({Sub(v_R, Value(0.03)), Value(0.676)}), MakeArray({Add(v_R, Value(0.018)), Value(0.682)}), MakeArray({Add(v_R, Value(0.029)), Value(0.692)}), MakeArray({Add(v_R, Value(0.024)), Value(0.704)}), MakeArray({Add(v_R, Value(0.004)), Value(0.714)}), MakeArray({v_R, Value(0.726)}), MakeArray({Sub(v_R, Value(0.003)), Value(0.806)}), MakeArray({Sub(v_R, Value(0.012)), Value(0.818)})}), K_map, {MakeFn([=](const Value& Self_, Args A_) mutable -> Value {
Value t212_ = A_[0];
Value v_P = GetIndex(t212_, Value(0.0));
Value v_Q = GetIndex(t212_, Value(1.0));
return MakeArray({v_P, Mul(v_Q, v_S)});
return Value();
})}), Value(72.0), S_11, Value(0.0), Value(0.0), Value(0.0)});
Set(v_A, K_Finish, Get(g_Finishes, K_WheelWhite));
CallMethod(v_A, K_Lathe, {CallMethod(MakeArray({MakeArray({Sub(v_R, Value(0.012)), Value(0.818)}), MakeArray({Sub(v_R, Value(0.05)), Value(0.82)})}), K_map, {MakeFn([=](const Value& Self_, Args A_) mutable -> Value {
Value t213_ = A_[0];
Value v_P = GetIndex(t213_, Value(0.0));
Value v_Q = GetIndex(t213_, Value(1.0));
return MakeArray({v_P, Mul(v_Q, v_S)});
return Value();
})}), Value(72.0), S_11, Value(0.0), Value(0.0), Value(0.0)});
Set(v_A, K_Finish, Get(g_Finishes, K_BlackEnamel));
CallMethod(v_A, K_Lathe, {CallMethod(MakeArray({MakeArray({Sub(v_R, Value(0.05)), Value(0.815)}), MakeArray({Sub(v_R, Value(0.1)), Value(0.812)}), MakeArray({Sub(v_R, Value(0.108)), Value(0.8)}), MakeArray({Sub(v_R, Value(0.108)), Value(0.7)}), MakeArray({Sub(v_R, Value(0.1)), Value(0.684)}), MakeArray({Sub(v_R, Value(0.03)), Value(0.676)})}), K_map, {MakeFn([=](const Value& Self_, Args A_) mutable -> Value {
Value t214_ = A_[0];
Value v_P = GetIndex(t214_, Value(0.0));
Value v_Q = GetIndex(t214_, Value(1.0));
return MakeArray({v_P, Mul(v_Q, v_S)});
return Value();
})}), Value(64.0), S_11, Value(0.0), Value(0.0), Value(0.0)});
CallMethod(v_A, K_Lathe, {CallMethod(MakeArray({MakeArray({Value(0.08), Value(0.67)}), MakeArray({Value(0.2), Value(0.67)}), MakeArray({Value(0.21), Value(0.69)}), MakeArray({Value(0.21), Value(0.84)}), MakeArray({Value(0.19), Value(0.86)}), MakeArray({Value(0.0), Value(0.86)})}), K_map, {MakeFn([=](const Value& Self_, Args A_) mutable -> Value {
Value t215_ = A_[0];
Value v_P = GetIndex(t215_, Value(0.0));
Value v_Q = GetIndex(t215_, Value(1.0));
return MakeArray({v_P, Mul(v_Q, v_S)});
return Value();
})}), Value(28.0), S_11, Value(0.0), Value(0.0), Value(0.0)});
Value v_Spokes = (Truthy(v_Heavy) ? Value(Value(16.0)) : Value(Value(13.0)));
{
Value v_K = Value(0.0);
for (; Lt(v_K, v_Spokes); PostAdd(v_K, 1.0)) {
{
Value v_T = Mul(Mul(Div(v_K, v_Spokes), Value(3.141592653589793)), Value(2.0));
CallMethod(v_A, K_Within, {F_PlaceAt(Value(), {Value(0.0), Value(0.0), Mul(Value(0.752), v_S), Value(0.0), v_T}), MakeFn([=](const Value& Self_, Args A_) mutable -> Value {
CallMethod(v_A, K_Prism, {MakeArray({MakeArray({Value(0.16), Neg(Value(0.048))}), MakeArray({Sub(v_R, Value(0.09)), Neg(Value(0.03))}), MakeArray({Sub(v_R, Value(0.09)), Value(0.03)}), MakeArray({Value(0.16), Value(0.048)})}), MakeArray(Args()), Neg(Value(0.03)), Value(0.03), Value(0.013)});
return Value();
})});
}
}
}
Value v_Weight = MakeArray(Args());
{
Value v_K = Value(0.0);
for (; Le(v_K, Value(14.0)); PostAdd(v_K, 1.0)) {
{
Value v_T = Add(Sub(Value(3.141592653589793), Value(0.72)), Mul(Div(v_K, Value(14.0)), Value(1.44)));
CallMethod(v_Weight, K_push, {MakeArray({Mul(P2{Math_cos({v_T}), (Sub(v_R, Value(0.095)))}), Mul(P2{Math_sin({v_T}), (Sub(v_R, Value(0.095)))})})});
}
}
}
CallMethod(v_A, K_Within, {F_PlaceAt(Value(), {Value(0.0), Value(0.0), Value(0.0), Value(0.0), v_Phase}), MakeFn([=](const Value& Self_, Args A_) mutable -> Value {
CallMethod(v_A, K_Prism, {v_Weight, MakeArray(Args()), Mul(v_S, Value(0.7)), Mul(v_S, Value(0.825)), Value(0.014)});
CallMethod(v_A, K_Prism, {F_FilletOutline(Value(), {MakeArray({MakeArray({Neg(Value(0.1)), Neg(Value(0.16)), Value(0.1)}), MakeArray({Add(v_Crank, Value(0.13)), Neg(Value(0.13)), Value(0.12)}), MakeArray({Add(v_Crank, Value(0.13)), Value(0.13), Value(0.12)}), MakeArray({Neg(Value(0.1)), Value(0.16), Value(0.1)})}), Value(5.0)}), MakeArray(Args()), Mul(v_S, Value(0.72)), Mul(v_S, Value(0.86)), Value(0.02)});
Set(v_A, K_Finish, Get(g_Finishes, K_WheelTread));
CallMethod(v_A, K_Cylinder, {MakeArray({v_Crank, Value(0.0), Mul(v_S, Value(0.84))}), MakeArray({v_Crank, Value(0.0), Mul(v_S, Value(1.2))}), Value(0.062), Value(18.0)});
return Value();
})});
}
}
}
return CallMethod(v_A, K_Finalize, Args());
return Value();
}

static Value F_RodEye(const Value& This, Args A_)
{
Value v_A = A_[0];
Value v_X = A_[1];
Value v_Z = A_[2];
Value v_Radius = A_[3];
Value v_Thick = A_[4];
Set(v_A, K_Finish, Get(g_Finishes, K_Stainless));
CallMethod(v_A, K_Lathe, {MakeArray({MakeArray({Value(0.062), Div(Neg(v_Thick), Value(2.0))}), MakeArray({v_Radius, Div(Neg(v_Thick), Value(2.0))}), MakeArray({v_Radius, Div(v_Thick, Value(2.0))}), MakeArray({Value(0.062), Div(v_Thick, Value(2.0))})}), Value(24.0), S_11, v_X, Value(0.0), v_Z});
Set(v_A, K_Finish, Get(g_Finishes, K_Brass));
CallMethod(v_A, K_Lathe, {MakeArray({MakeArray({Value(0.0), Add(Div(v_Thick, Value(2.0)), Value(0.006))}), MakeArray({Value(0.07), Add(Div(v_Thick, Value(2.0)), Value(0.006))}), MakeArray({Value(0.074), Sub(Div(v_Thick, Value(2.0)), Value(0.01))})}), Value(18.0), S_11, v_X, Value(0.0), v_Z});
return Value();
}

static Value F_ConstructDriverGear(const Value& This, Args A_)
{
Value v_D = A_[0];
Value v_Axles = A_[1];
Value v_CylinderX = A_[2];
Value v_Crank = Value(0.33);
Value v_MainAxle = (SEq(Get(v_D, K_Drivers), Value(3.0)) ? Value(Value(1.0)) : Value(Math_max({Value(0.0), Sub(Get(v_D, K_Drivers), Value(3.0))})));
Value v_RodLength = Sub(Sub(v_CylinderX, Value(1.35)), GetIndex(v_Axles, v_MainAxle));
Value v_Side = New(g_SurfaceAccumulator, Args());
Value v_Offsets = CallMethod(v_Axles, K_map, {MakeFn([=](const Value& Self_, Args A_) mutable -> Value {
Value v_X = A_[0];
return Sub(v_X, GetIndex(v_Axles, v_MainAxle));
return Value();
})});
{
Value v_I = Value(0.0);
for (; Lt(v_I, Sub(Get(v_Offsets, K_length), Value(1.0))); PostAdd(v_I, 1.0)) {
{
Value t216_ = MakeArray({Math_min({GetIndex(v_Offsets, v_I), GetIndex(v_Offsets, Add(v_I, Value(1.0)))}), Math_max({GetIndex(v_Offsets, v_I), GetIndex(v_Offsets, Add(v_I, Value(1.0)))})});
Value v_Xa = GetIndex(t216_, Value(0.0));
Value v_Xb = GetIndex(t216_, Value(1.0));
Set(v_Side, K_Finish, Get(g_Finishes, K_Stainless));
CallMethod(v_Side, K_Prism, {F_FilletOutline(Value(), {MakeArray({MakeArray({Add(v_Xa, Value(0.08)), Neg(Value(0.055)), Value(0.02)}), MakeArray({Sub(v_Xb, Value(0.08)), Neg(Value(0.055)), Value(0.02)}), MakeArray({Sub(v_Xb, Value(0.08)), Value(0.055), Value(0.02)}), MakeArray({Add(v_Xa, Value(0.08)), Value(0.055), Value(0.02)})}), Value(3.0)}), MakeArray({F_FilletOutline(Value(), {MakeArray({MakeArray({Add(v_Xa, Value(0.2)), Neg(Value(0.026)), Value(0.02)}), MakeArray({Add(v_Xa, Value(0.2)), Value(0.026), Value(0.02)}), MakeArray({Sub(v_Xb, Value(0.2)), Value(0.026), Value(0.02)}), MakeArray({Sub(v_Xb, Value(0.2)), Neg(Value(0.026)), Value(0.02)})}), Value(3.0)})}), Value(0.93), Value(0.98), Value(0.006)});
CallMethod(v_Side, K_Prism, {MakeArray({MakeArray({Add(v_Xa, Value(0.18)), Neg(Value(0.03))}), MakeArray({Sub(v_Xb, Value(0.18)), Neg(Value(0.03))}), MakeArray({Sub(v_Xb, Value(0.18)), Value(0.03)}), MakeArray({Add(v_Xa, Value(0.18)), Value(0.03)})}), MakeArray(Args()), Value(0.94), Value(0.968), Value(0.002)});
}
}
}
{
Value t217_ = Iter(v_Offsets);
for (size_t t218_ = 0u; t218_ < Length(t217_); ++t218_) {
Value v_X = ElementAt(t217_, t218_);
F_RodEye(Value(), {v_Side, v_X, Value(0.955), Value(0.12), Value(0.075)});
}
}
Value v_Main = New(g_SurfaceAccumulator, Args());
Set(v_Main, K_Finish, Get(g_Finishes, K_Stainless));
CallMethod(v_Main, K_Prism, {F_FilletOutline(Value(), {MakeArray({MakeArray({Value(0.08), Neg(Value(0.075)), Value(0.02)}), MakeArray({Sub(v_RodLength, Value(0.06)), Neg(Value(0.05)), Value(0.02)}), MakeArray({Sub(v_RodLength, Value(0.06)), Value(0.05), Value(0.02)}), MakeArray({Value(0.08), Value(0.075), Value(0.02)})}), Value(3.0)}), MakeArray({F_FilletOutline(Value(), {MakeArray({MakeArray({Value(0.24), Neg(Value(0.04)), Value(0.02)}), MakeArray({Value(0.24), Value(0.04), Value(0.02)}), MakeArray({Sub(v_RodLength, Value(0.2)), Value(0.024), Value(0.02)}), MakeArray({Sub(v_RodLength, Value(0.2)), Neg(Value(0.024)), Value(0.02)})}), Value(3.0)})}), Value(1.06), Value(1.12), Value(0.007)});
CallMethod(v_Main, K_Prism, {MakeArray({MakeArray({Value(0.2), Neg(Value(0.045))}), MakeArray({Sub(v_RodLength, Value(0.16)), Neg(Value(0.028))}), MakeArray({Sub(v_RodLength, Value(0.16)), Value(0.028)}), MakeArray({Value(0.2), Value(0.045)})}), MakeArray(Args()), Value(1.074), Value(1.104), Value(0.002)});
F_RodEye(Value(), {v_Main, Value(0.0), Value(1.09), Value(0.15), Value(0.09)});
F_RodEye(Value(), {v_Main, v_RodLength, Value(1.09), Value(0.1), Value(0.08)});
Value v_Cross = New(g_SurfaceAccumulator, Args());
Set(v_Cross, K_Finish, Get(g_Finishes, K_CastSteel));
CallMethod(v_Cross, K_Box, {Value(0.0), Value(0.0), Value(1.0), Value(0.34), Value(0.34), Value(0.09), Value(0.02)});
CallMethod(v_Cross, K_Box, {Value(0.0), Value(0.19), Value(1.0), Value(0.42), Value(0.06), Value(0.15), Value(0.012)});
CallMethod(v_Cross, K_Box, {Value(0.0), Neg(Value(0.19)), Value(1.0), Value(0.42), Value(0.06), Value(0.15), Value(0.012)});
Set(v_Cross, K_Finish, Get(g_Finishes, K_WheelTread));
CallMethod(v_Cross, K_Cylinder, {MakeArray({Value(0.15), Value(0.0), Value(1.0)}), MakeArray({Value(1.35), Value(0.0), Value(1.0)}), Value(0.04), Value(14.0)});
return MakeObject({{K_CrankRadius, v_Crank}, {K_RodLength, v_RodLength}, {K_MainAxle, v_MainAxle}, {K_CylinderY, Get(v_D, K_Radius)}, {K_SideRod, CallMethod(v_Side, K_Finalize, Args())}, {K_MainRod, CallMethod(v_Main, K_Finalize, Args())}, {K_Crosshead, CallMethod(v_Cross, K_Finalize, Args())}});
return Value();
}

static Value F_ConstructSmallTruck(const Value& This, Args A_)
{
Value v_Axles = A_[0];
Value v_Radius = A_[1];
Value v_Donor = F_ConstructBogie(Value(), {S_53, Value(0.0), Value(0.0)});
Value v_A = New(g_SurfaceAccumulator, Args());
Value v_Places2 = (SEq(v_Axles, Value(1.0)) ? Value(MakeArray({Value(0.0)})) : Value(MakeArray({Neg(Value(1.0)), Value(1.0)})));
Set(v_A, K_Finish, Get(g_Finishes, K_CastSteel));
{
Value t219_ = Iter(MakeArray({Neg(Value(1.0)), Value(1.0)}));
for (size_t t220_ = 0u; t220_ < Length(t219_); ++t220_) {
Value v_Side = ElementAt(t219_, t220_);
{
CallMethod(v_A, K_Box, {Value(0.0), Add(v_Radius, Value(0.12)), Mul(v_Side, Value(0.52)), (SEq(v_Axles, Value(1.0)) ? Value(Value(0.7)) : Value(Value(2.7))), Value(0.12), Value(0.07), Value(0.015)});
{
Value t221_ = Iter(v_Places2);
for (size_t t222_ = 0u; t222_ < Length(t221_); ++t222_) {
Value v_X = ElementAt(t221_, t222_);
{
CallMethod(v_A, K_Box, {v_X, v_Radius, Mul(v_Side, Value(0.52)), Value(0.24), Value(0.3), Value(0.13), Value(0.025)});
F_LeafSpring(Value(), {v_A, v_X, Add(v_Radius, Value(0.29)), Mul(v_Side, Value(0.52)), Value(0.72), Value(0.05), Value(6.0), Value(0.08)});
}
}
}
}
}
}
Set(v_A, K_Finish, Get(g_Finishes, K_CastSteel));
CallMethod(v_A, K_Box, {Value(0.0), Add(v_Radius, Value(0.14)), Value(0.0), Value(0.3), Value(0.14), Value(1.04), Value(0.03)});
Value v_Scale = Div(v_Radius, Get(v_Donor, K_WheelRadius));
Value v_Wheel = Get(v_Donor, K_WheelSet);
{
Value v_I = Value(0.0);
for (; Lt(v_I, Get(Get(v_Wheel, K_Position), K_length)); (v_I = Add(P2{v_I, Value(3.0)}))) {
{
([&]() -> Value { Value o_ = Get(v_Wheel, K_Position); Value i_ = v_I; Value r_ = Mul(P2{GetIndex(o_, i_), v_Scale}); SetIndex(o_, i_, r_); return r_; }());
([&]() -> Value { Value o_ = Get(v_Wheel, K_Position); Value i_ = Add(v_I, Value(1.0)); Value r_ = Mul(P2{GetIndex(o_, i_), v_Scale}); SetIndex(o_, i_, r_); return r_; }());
SetIndex(P3{Get(v_Wheel, K_Position), Add(v_I, Value(2.0)), Mul(P2{Math_sign({GetIndex(Get(v_Wheel, K_Position), Add(v_I, Value(2.0)))}), Math_min({Math_abs({GetIndex(Get(v_Wheel, K_Position), Add(v_I, Value(2.0)))}), Value(0.86)})})});
}
}
}
return MakeObject({{K_Chassis, CallMethod(v_A, K_Finalize, Args())}, {K_WheelSet, v_Wheel}, {K_AxlePositions, v_Places2}, {K_WheelRadius, v_Radius}});
return Value();
}

static Value F_Heap(const Value& This, Args A_)
{
Value v_A = A_[0];
Value v_X0 = A_[1];
Value v_X1 = A_[2];
Value v_HalfZ = A_[3];
Value v_Floor = A_[4];
Value v_Rise = A_[5];
Value v_Paint = A_[6];
Value v_Grain = A_[7];
Value v_Seed = A_[8];
Set(v_A, K_Finish, v_Paint);
Value v_Nx = Math_ceil({Div((Sub(v_X1, v_X0)), Value(0.085))});
Value v_Nz = Math_ceil({Div(Mul(v_HalfZ, Value(2.0)), Value(0.085))});
Value v_Top = MakeFn([=](const Value& Self_, Args A_) mutable -> Value {
Value v_X = A_[0];
Value v_Z = A_[1];
Value v_E = Math_min({Value(1.0), Div(P2{Math_min({Sub(v_X, v_X0), Sub(v_X1, v_X)}), Value(0.9)})});
Value v_W = Math_min({Value(1.0), Div(P2{(Sub(P2{v_HalfZ, Math_abs({v_Z})})), Value(0.7)})});
return Add(P2{Add(P2{Add(P2{v_Floor, Mul(P2{Mul(P2{Mul(P2{v_Rise, Math_sqrt({Math_max({Value(0.0), v_E})})}), (Add(P2{Value(0.45), Mul(P2{Value(0.55), Math_max({Value(0.0), v_W})})}))}), (Add(P2{Value(0.8), Mul(P2{Value(0.4), F_SmoothNoise3(Value(), {Mul(v_X, Value(0.8)), Mul(v_Z, Value(0.8)), v_Seed})})}))})}), Mul(P2{(Sub(P2{F_SmoothNoise3(Value(), {Mul(v_X, Value(6.0)), Mul(v_Z, Value(6.0)), v_Seed}), Value(0.5)})), v_Grain})}), Mul(P2{Mul(P2{(Sub(P2{F_SmoothNoise3(Value(), {Mul(v_X, Value(15.0)), Mul(v_Z, Value(15.0)), v_Seed}), Value(0.5)})), v_Grain}), Value(0.7)})});
return Value();
});
Value v_Grid = MakeArray(Args());
{
Value v_I = Value(0.0);
for (; Le(v_I, v_Nx); PostAdd(v_I, 1.0)) {
{
{
Value v_J = Value(0.0);
for (; Le(v_J, v_Nz); PostAdd(v_J, 1.0)) {
{
Value v_X = Add(v_X0, Div(Mul((Sub(v_X1, v_X0)), v_I), v_Nx));
Value v_Z = Add(Neg(v_HalfZ), Div(Mul(Mul(v_HalfZ, Value(2.0)), v_J), v_Nz));
Value v_H = Value(0.03);
CallMethod(v_Grid, K_push, {CallMethod(v_A, K_Vertex, {v_X, Call(v_Top, Value(), {v_X, v_Z}), v_Z, Div(P2{(Sub(P2{Call(v_Top, Value(), {Sub(v_X, v_H), v_Z}), Call(v_Top, Value(), {Add(v_X, v_H), v_Z})})), (Mul(Value(2.0), v_H))}), Value(1.0), Div(P2{(Sub(P2{Call(v_Top, Value(), {v_X, Sub(v_Z, v_H)}), Call(v_Top, Value(), {v_X, Add(v_Z, v_H)})})), (Mul(Value(2.0), v_H))})})});
}
}
}
}
}
}
{
Value v_I = Value(0.0);
for (; Lt(v_I, v_Nx); PostAdd(v_I, 1.0)) {
{
Value v_J = Value(0.0);
for (; Lt(v_J, v_Nz); PostAdd(v_J, 1.0)) {
CallMethod(v_A, K_Quad, {GetIndex(v_Grid, Add(Mul(v_I, (Add(v_Nz, Value(1.0)))), v_J)), GetIndex(v_Grid, Add(Mul((Add(v_I, Value(1.0))), (Add(v_Nz, Value(1.0)))), v_J)), GetIndex(v_Grid, Add(Add(Mul((Add(v_I, Value(1.0))), (Add(v_Nz, Value(1.0)))), v_J), Value(1.0))), GetIndex(v_Grid, Add(Add(Mul(v_I, (Add(v_Nz, Value(1.0)))), v_J), Value(1.0)))});
}
}
}
}
return Value();
}

static Value F_SteamLocomotive(const Value& This, Args A_)
{
Value v_D = A_[0];
Value v_R = Get(v_D, K_Radius);
Value v_Pitch = Add(Mul(v_R, Value(2.0)), Value(0.14));
Value v_Raw = Array_from({MakeObject({{K_length, Get(v_D, K_Drivers)}}), MakeFn([=](const Value& Self_, Args A_) mutable -> Value {
Value v__ = A_[0];
Value v_I = A_[1];
return Mul((Sub(v_I, Div((Sub(Get(v_D, K_Drivers), Value(1.0))), Value(2.0)))), v_Pitch);
return Value();
})});
Value v_RearDriver = GetIndex(v_Raw, Value(0.0));
Value v_FrontDriver = GetIndex(v_Raw, Sub(Get(v_Raw, K_length), Value(1.0)));
Value v_CylinderX = Add(Add(v_FrontDriver, v_R), Value(0.85));
Value v_SmokeFront = Add(v_CylinderX, ((SEq(Get(v_D, K_PilotAxles), Value(2.0)) ? Value(Value(1.15)) : Value(Value(0.95)))));
Value v_BeamX = Add(v_SmokeFront, Value(0.72));
Value v_TrailX = Sub(Sub(v_RearDriver, v_R), ((SEq(Get(v_D, K_TrailingAxles), Value(2.0)) ? Value(Value(1.25)) : Value(Value(0.85)))));
Value v_CabFront = (Truthy(Get(v_D, K_TrailingAxles)) ? Value(Sub(v_TrailX, Value(0.1))) : Value(Sub(v_RearDriver, Mul(v_R, Value(0.4)))));
Value v_CabRear = Sub(v_CabFront, Value(2.05));
Value v_Shift = Div(Neg((Add(v_BeamX, v_CabRear))), Value(2.0));
Value v_Length = Sub(v_BeamX, v_CabRear);
Value v_By = Get(v_D, K_BoilerY);
Value v_Br = Get(v_D, K_BoilerRadius);
Value v_Axles = CallMethod(v_Raw, K_map, {MakeFn([=](const Value& Self_, Args A_) mutable -> Value {
Value v_X = A_[0];
return Add(v_X, v_Shift);
return Value();
})});
Value v_At = MakeFn([=](const Value& Self_, Args A_) mutable -> Value {
Value v_X = A_[0];
return Add(v_X, v_Shift);
return Value();
});
Value v_SmokeRear = Sub(v_CylinderX, Value(0.75));
Value v_BoilerPaint = (Truthy(Get(v_D, K_Painted)) ? Value(Get(g_Finishes, K_Paint)) : Value(Get(g_Finishes, K_BlackEnamel)));
Value v_Boiler = MakeObject({{K_CentreX, Call(v_At, Value(), {Div((Add(v_CabFront, v_SmokeRear)), Value(2.0))})}, {K_Length, Sub(v_SmokeRear, v_CabFront)}, {K_Section, MakeObject({{K_Category, S_58}, {K_Width, Mul(v_Br, Value(2.0))}, {K_FloorY, Sub(v_By, v_Br)}, {K_RoofY, Add(v_By, v_Br)}, {K_SillInset, Value(0.0)}, {K_SillRadius, Value(0.0)}, {K_CantInset, Value(0.0)}, {K_CantrailY, v_By}, {K_RoofExponent, Value(2.0)}})}, {K_Front, MakeObject({{K_Style, S_59}, {K_Reach, Value(0.02)}})}, {K_Rear, MakeObject({{K_Style, S_59}, {K_Reach, Value(0.02)}})}, {K_Apertures, MakeArray(Args())}, {K_Reliefs, MakeArray(Args())}, {K_SkinFinish, v_BoilerPaint}, {K_LinerFinish, Get(g_Finishes, K_CastSteel)}, {K_Thickness, Value(0.05)}, {K_RibPitch, Value(1.1)}, {K_GlassLoss, Value(0.0)}});
Value v_Smokebox = ([&]() -> Value { Value o_ = NewObject(); Assign(o_, v_Boiler); Set(o_, K_CentreX, Call(v_At, Value(), {Div((Add(v_SmokeRear, v_SmokeFront)), Value(2.0))})); Set(o_, K_Length, Sub(Sub(v_SmokeFront, v_SmokeRear), Value(0.1))); Set(o_, K_Section, ([&]() -> Value { Value o_ = NewObject(); Assign(o_, Get(v_Boiler, K_Section)); Set(o_, K_Width, Add(Mul(v_Br, Value(2.0)), Value(0.05))); Set(o_, K_FloorY, Sub(Sub(v_By, v_Br), Value(0.025))); Set(o_, K_RoofY, Add(Add(v_By, v_Br), Value(0.025))); return o_; }())); Set(o_, K_Front, MakeObject({{K_Style, S_60}, {K_Reach, Value(0.1)}})); Set(o_, K_SkinFinish, Get(g_Finishes, K_SmokeboxBlack)); return o_; }());
Value v_CabWidth = Value(2.86);
Value v_CabRoof = Value(3.95);
Value v_Cab = MakeObject({{K_CentreX, Call(v_At, Value(), {Div((Add(v_CabFront, v_CabRear)), Value(2.0))})}, {K_Length, Sub(Sub(v_CabFront, v_CabRear), Value(0.08))}, {K_Section, MakeObject({{K_Category, S_44}, {K_Width, v_CabWidth}, {K_FloorY, Value(1.32)}, {K_RoofY, v_CabRoof}, {K_SillInset, Value(0.02)}, {K_SillRadius, Value(0.05)}, {K_CantInset, Value(0.03)}, {K_CantrailY, Value(3.3)}, {K_RoofExponent, Value(2.2)}})}, {K_Front, MakeObject({{K_Style, S_59}, {K_Reach, Value(0.04)}})}, {K_Rear, MakeObject({{K_Style, S_59}, {K_Reach, Value(0.04)}})}, {K_Apertures, MakeArray(SpreadList({{CallMethod(MakeArray({S_36, S_37}), K_flatMap, {MakeFn([=](const Value& Self_, Args A_) mutable -> Value {
Value v_Plane = A_[0];
return CallMethod(MakeArray({Neg(Value(0.42)), Value(0.42)}), K_map, {MakeFn([=](const Value& Self_, Args A_) mutable -> Value {
Value v_Off = A_[0];
return (MakeObject({{K_Plane, v_Plane}, {K_Pane, (Gt(v_Off, Value(0.0)) ? Value(S_39) : Value(S_40))}, {K_U, Add(P2{Call(v_At, Value(), {Div((Add(v_CabFront, v_CabRear)), Value(2.0))}), v_Off})}, {K_V, Value(2.62)}, {K_HalfU, Value(0.33)}, {K_HalfV, Value(0.4)}, {K_Radius, Value(0.05)}, {K_Depth, Value(0.02)}, {K_Trim, MakeObject({{K_Reach, Value(0.045)}, {K_Height, Value(0.014)}, {K_Finish, (Truthy(Get(v_D, K_Painted)) ? Value(Get(g_Finishes, K_Brass)) : Value(Get(g_Finishes, K_BlackEnamel)))}})}}));
return Value();
})});
return Value();
})}), true}, {MakeObject({{K_Plane, S_42}, {K_Pane, S_40}, {K_U, Value(0.0)}, {K_V, Value(2.35)}, {K_HalfU, Value(1.12)}, {K_HalfV, Value(1.0)}, {K_Radius, Value(0.1)}, {K_Depth, Value(0.03)}}), false}, {CallMethod(MakeArray({Neg(Value(1.0)), Value(1.0)}), K_map, {MakeFn([=](const Value& Self_, Args A_) mutable -> Value {
Value v_S = A_[0];
return (MakeObject({{K_Plane, S_41}, {K_Pane, S_39}, {K_U, Mul(v_S, Value(1.14))}, {K_V, Value(3.0)}, {K_HalfU, Value(0.16)}, {K_HalfV, Value(0.32)}, {K_Radius, Value(0.05)}, {K_Depth, Value(0.02)}, {K_Trim, MakeObject({{K_Reach, Value(0.03)}, {K_Height, Value(0.012)}, {K_Finish, Get(g_Finishes, K_Brass)}})}}));
return Value();
})}), true}}))}, {K_Reliefs, MakeArray(Args())}, {K_SkinFinish, Get(g_Finishes, K_Paint)}, {K_LinerFinish, Get(g_Finishes, K_InteriorPanel)}, {K_Thickness, Value(0.05)}, {K_RibPitch, Value(0.7)}, {K_GlassLoss, Value(0.0)}});
Value v_Gear = F_ConstructDriverGear(Value(), {v_D, v_Axles, Call(v_At, Value(), {v_CylinderX})});
Value v_RunningParts = MakeArray({MakeObject({{K_X, Value(0.0)}, {K_Name, S_61}, {K_Custom, MakeObject({{K_Chassis, Null()}, {K_WheelSet, F_ConstructSpokedWheelSet(Value(), {v_R, Get(v_Gear, K_CrankRadius), Value(Gt(v_R, Value(0.8)))})}, {K_AxlePositions, v_Axles}, {K_WheelRadius, v_R}, {K_Gear, v_Gear}})}})});
CallMethod(v_RunningParts, K_push, {MakeObject({{K_X, Call(v_At, Value(), {Add(v_CylinderX, ((SEq(Get(v_D, K_PilotAxles), Value(1.0)) ? Value(Value(1.02)) : Value(Value(0.0)))))})}, {K_Name, S_62}, {K_Custom, F_ConstructSmallTruck(Value(), {Get(v_D, K_PilotAxles), Value(0.44)})}})});
if (Truthy(Get(v_D, K_TrailingAxles))) {
CallMethod(v_RunningParts, K_push, {MakeObject({{K_X, Call(v_At, Value(), {v_TrailX})}, {K_Name, S_63}, {K_Custom, F_ConstructSmallTruck(Value(), {Get(v_D, K_TrailingAxles), Value(0.52)})}})});
}
return MakeObject({{K_Label, Concat({S_46, Mul(Get(v_D, K_PilotAxles), Value(2.0)), S_52, Mul(Get(v_D, K_Drivers), Value(2.0)), S_52, Mul(Get(v_D, K_TrailingAxles), Value(2.0)), S_64})}, {K_Length, v_Length}, {K_HalfWidth, Value(1.45)}, {K_SillY, Value(1.3)}, {K_RoofY, v_CabRoof}, {K_Hulls, MakeArray({v_Boiler, v_Smokebox, v_Cab})}, {K_RunningGear, v_RunningParts}, {K_AnchorX, MakeArray({GetIndex(v_Axles, Sub(Get(v_Axles, K_length), Value(1.0))), GetIndex(v_Axles, Value(0.0))})}, {K_LiveryPattern, Value(0.0)}, {K_Couplings, MakeObject({{K_Front, Get(v_D, K_Coupling)}, {K_Rear, S_65}})}, {K_Gangway, MakeObject({{K_Name, S_66}, {K_Width, Value(0.0)}, {K_FloorY, Value(0.0)}, {K_RoofY, Value(0.0)}})}, {K_WireContact, Value(false)}, {K_Lettering, MakeArray({MakeObject({{K_Category, S_67}, {K_X, Call(v_At, Value(), {Div((Add(v_CabFront, v_CabRear)), Value(2.0))})}, {K_Y, Value(1.86)}, {K_Height, Value(0.32)}, {K_Side, Value(0.0)}})})}, {K_Fit, MakeFn([=](const Value& This, Args A_) mutable -> Value {
Value v_A = A_[0];
Value v__Glass = A_[1];
Value v__Hulls = A_[2];
Value v_S = A_[3];
Value v_Plate = (Truthy(Get(v_D, K_Painted)) ? Value(Get(g_Finishes, K_Paint)) : Value(Get(g_Finishes, K_BlackEnamel)));
{
Value t223_ = Iter(MakeArray({Neg(Value(1.0)), Value(1.0)}));
for (size_t t224_ = 0u; t224_ < Length(t223_); ++t224_) {
Value v_Side = ElementAt(t223_, t224_);
{
Set(v_A, K_Finish, (Truthy(Get(v_D, K_Painted)) ? Value(Get(g_Finishes, K_SignalRed)) : Value(Get(g_Finishes, K_BlackEnamel))));
CallMethod(v_A, K_Box, {Call(v_At, Value(), {Div((Add(v_BeamX, v_CabRear)), Value(2.0))}), Add(v_R, Value(0.22)), Mul(v_Side, Value(0.58)), Sub(v_Length, Value(0.4)), Value(0.42), Value(0.05)});
Set(v_A, K_Finish, Get(g_Finishes, K_BlackEnamel));
Value v_BoardY = Add(v_R, Value(0.92));
CallMethod(v_A, K_Box, {Call(v_At, Value(), {Div((Add(Add(v_CabFront, v_CylinderX), Value(0.35))), Value(2.0))}), v_BoardY, Mul(v_Side, Value(1.18)), Sub(Add(v_CylinderX, Value(0.35)), v_CabFront), Value(0.035), Value(0.56)});
Set(v_A, K_Finish, v_Plate);
CallMethod(v_A, K_Box, {Call(v_At, Value(), {Div((Add(Add(v_CabFront, v_CylinderX), Value(0.35))), Value(2.0))}), Sub(v_BoardY, Value(0.07)), Mul(v_Side, Value(1.44)), Sub(Add(v_CylinderX, Value(0.35)), v_CabFront), Value(0.14), Value(0.025)});
Set(v_A, K_Finish, Get(g_Finishes, K_BlackEnamel));
CallMethod(v_A, K_Tube, {F_RoundedPath(Value(), {MakeArray({MakeArray({Call(v_At, Value(), {Add(v_CylinderX, Value(0.35))}), v_BoardY, Mul(v_Side, Value(1.18))}), MakeArray({Call(v_At, Value(), {Add(v_CylinderX, Value(0.62))}), Sub(v_BoardY, Value(0.02)), Mul(v_Side, Value(1.18))}), MakeArray({Call(v_At, Value(), {Sub(v_BeamX, Value(0.35))}), Value(1.34), Mul(v_Side, Value(1.18))}), MakeArray({Call(v_At, Value(), {v_BeamX}), Value(1.32), Mul(v_Side, Value(1.18))})}), Value(0.15)}), Value(0.035), Value(8.0)});
{
Value v_K = Value(0.0);
for (; Lt(v_K, Value(3.0)); PostAdd(v_K, 1.0)) {
CallMethod(v_A, K_Box, {Call(v_At, Value(), {Add(Add(v_CylinderX, Value(0.62)), Mul(v_K, Value(0.2)))}), Sub(Sub(v_BoardY, Value(0.16)), Mul(v_K, Value(0.17))), Mul(v_Side, Value(1.12)), Value(0.2), Value(0.025), Value(0.42)});
}
}
Set(v_A, K_Finish, v_Plate);
CallMethod(v_A, K_Lathe, {MakeArray({MakeArray({Value(0.3), Neg(Value(0.52))}), MakeArray({Value(0.37), Neg(Value(0.5))}), MakeArray({Value(0.37), Value(0.5)}), MakeArray({Value(0.3), Value(0.52)})}), Value(32.0), S_9, Call(v_At, Value(), {v_CylinderX}), v_R, Mul(v_Side, Value(1.0))});
CallMethod(v_A, K_Lathe, {MakeArray({MakeArray({Value(0.18), Neg(Value(0.6))}), MakeArray({Value(0.21), Neg(Value(0.58))}), MakeArray({Value(0.21), Value(0.58)}), MakeArray({Value(0.18), Value(0.6)})}), Value(26.0), S_9, Call(v_At, Value(), {v_CylinderX}), Add(v_R, Value(0.52)), Mul(v_Side, Value(0.92))});
CallMethod(v_A, K_Box, {Call(v_At, Value(), {v_CylinderX}), Add(v_R, Value(0.28)), Mul(v_Side, Value(0.86)), Value(0.96), Value(0.52), Value(0.46), Value(0.05)});
Set(v_A, K_Finish, Get(g_Finishes, K_Stainless));
{
Value t225_ = Iter(MakeArray({Neg(Value(1.0)), Value(1.0)}));
for (size_t t226_ = 0u; t226_ < Length(t225_); ++t226_) {
Value v_E = ElementAt(t225_, t226_);
{
CallMethod(v_A, K_Lathe, {MakeArray({MakeArray({Value(0.0), Mul(Value(0.53), v_E)}), MakeArray({Value(0.26), Mul(Value(0.53), v_E)}), MakeArray({Value(0.3), Mul(Value(0.52), v_E)})}), Value(28.0), S_9, Call(v_At, Value(), {v_CylinderX}), v_R, Mul(v_Side, Value(1.0))});
CallMethod(v_A, K_Lathe, {MakeArray({MakeArray({Value(0.0), Mul(Value(0.61), v_E)}), MakeArray({Value(0.14), Mul(Value(0.61), v_E)}), MakeArray({Value(0.18), Mul(Value(0.6), v_E)})}), Value(24.0), S_9, Call(v_At, Value(), {v_CylinderX}), Add(v_R, Value(0.52)), Mul(v_Side, Value(0.92))});
}
}
}
{
Value t227_ = Iter(MakeArray({Neg(Value(0.235)), Value(0.235)}));
for (size_t t228_ = 0u; t228_ < Length(t227_); ++t228_) {
Value v_Dy = ElementAt(t227_, t228_);
CallMethod(v_A, K_Box, {Call(v_At, Value(), {Sub(v_CylinderX, Value(1.35))}), Add(v_R, v_Dy), Mul(v_Side, Value(1.0)), Value(1.6), Value(0.045), Value(0.11)});
}
}
Set(v_A, K_Finish, Get(g_Finishes, K_DarkSteel));
CallMethod(v_A, K_Box, {Call(v_At, Value(), {Sub(v_CylinderX, Value(2.05))}), Add(v_R, Value(0.36)), Mul(v_Side, Value(0.86)), Value(0.09), Value(0.95), Value(0.5)});
CallMethod(v_A, K_Cylinder, {MakeArray({Call(v_At, Value(), {Sub(v_CylinderX, Value(0.6))}), Add(v_R, Value(0.52)), Mul(v_Side, Value(0.95))}), MakeArray({Call(v_At, Value(), {Sub(v_CylinderX, Value(2.0))}), Add(v_R, Value(0.56)), Mul(v_Side, Value(0.95))}), Value(0.026), Value(10.0)});
F_Strap(Value(), {v_A, MakeArray({MakeArray({Call(v_At, Value(), {Sub(v_CylinderX, Value(2.15))}), Add(v_R, Value(0.32))}), MakeArray({Call(v_At, Value(), {Sub(v_CylinderX, Value(2.05))}), Add(v_R, Value(0.52))}), MakeArray({Call(v_At, Value(), {Sub(v_CylinderX, Value(2.12))}), Add(v_R, Value(0.76))})}), Value(0.07), Mul(v_Side, Value(1.0)), Value(0.06)});
Value v_RailY = Add(v_By, Mul(v_Br, Value(0.42)));
Value v_RailZ = Mul(v_Side, (Add(Mul(v_Br, Value(0.93)), Value(0.07))));
Set(v_A, K_Finish, Get(g_Finishes, K_Stainless));
CallMethod(v_A, K_Cylinder, {MakeArray({Call(v_At, Value(), {v_CabFront}), v_RailY, v_RailZ}), MakeArray({Call(v_At, Value(), {Sub(v_SmokeFront, Value(0.1))}), v_RailY, v_RailZ}), Value(0.017), Value(9.0)});
{
Value v_X = Add(v_CabFront, Value(0.5));
for (; Lt(v_X, Sub(v_SmokeFront, Value(0.2))); (v_X = Add(P2{v_X, Value(1.15)}))) {
CallMethod(v_A, K_Cylinder, {MakeArray({Call(v_At, Value(), {v_X}), Sub(v_RailY, Value(0.01)), Mul(Mul(v_Side, v_Br), Value(0.88))}), MakeArray({Call(v_At, Value(), {v_X}), v_RailY, v_RailZ}), Value(0.014), Value(8.0)});
}
}
Set(v_A, K_Finish, Get(g_Finishes, K_Copper));
CallMethod(v_A, K_Tube, {F_RoundedPath(Value(), {MakeArray({MakeArray({Call(v_At, Value(), {Add(v_CabFront, Value(0.2))}), Sub(v_By, Mul(v_Br, Value(0.5))), Mul(v_Side, (Add(Mul(v_Br, Value(0.88)), Value(0.03))))}), MakeArray({Call(v_At, Value(), {Sub(v_SmokeRear, Value(1.7))}), Sub(v_By, Mul(v_Br, Value(0.5))), Mul(v_Side, (Add(Mul(v_Br, Value(0.88)), Value(0.03))))}), MakeArray({Call(v_At, Value(), {Sub(v_SmokeRear, Value(1.3))}), Add(v_By, Mul(v_Br, Value(0.1))), Mul(v_Side, (Add(v_Br, Value(0.04))))}), MakeArray({Call(v_At, Value(), {Sub(v_SmokeRear, Value(1.2))}), Add(v_By, Mul(v_Br, Value(0.72))), Mul(v_Side, (Mul(v_Br, Value(0.72))))})}), Value(0.22), Value(7.0)}), Value(0.032), Value(10.0)});
Set(v_A, K_Finish, Get(g_Finishes, K_DarkSteel));
{
Value t229_ = Iter(v_Axles);
for (size_t t230_ = 0u; t230_ < Length(t229_); ++t230_) {
Value v_X = ElementAt(t229_, t230_);
CallMethod(v_A, K_Tube, {F_RoundedPath(Value(), {MakeArray({MakeArray({Call(v_At, Value(), {Value(0.3)}), Add(v_By, Mul(v_Br, Value(0.9))), Mul(Mul(v_Side, v_Br), Value(0.46))}), MakeArray({Add(v_X, Value(0.4)), v_By, Mul(v_Side, (Add(v_Br, Value(0.03))))}), MakeArray({Add(v_X, Mul(v_R, Value(0.86))), Add(v_R, Value(0.7)), Mul(v_Side, Value(0.86))}), MakeArray({Add(v_X, Mul(v_R, Value(0.92))), Value(0.16), Mul(v_Side, Value(0.78))})}), Value(0.35), Value(5.0)}), Value(0.014), Value(7.0)});
}
}
{
Value t231_ = Iter(v_Axles);
for (size_t t232_ = 0u; t232_ < Length(t231_); ++t232_) {
Value v_X = ElementAt(t231_, t232_);
F_LeafSpring(Value(), {v_A, v_X, Add(v_R, Value(0.36)), Mul(v_Side, Value(0.5)), Value(0.95), Value(0.07), Value(8.0), Value(0.1)});
}
}
if (Truthy(Get(v_D, K_Deflectors))) {
{
Set(v_A, K_Finish, v_Plate);
CallMethod(v_A, K_Within, {F_PlaceAt(Value(), {Value(0.0), Value(0.0), Value(0.0), Value(0.0), Value(0.0), Mul(v_Side, Value(0.05))}), MakeFn([=](const Value& Self_, Args A_) mutable -> Value {
return CallMethod(v_A, K_Prism, {F_FilletOutline(Value(), {MakeArray({MakeArray({Call(v_At, Value(), {Add(v_SmokeRear, Value(0.1))}), Add(v_BoardY, Value(0.05)), Value(0.05)}), MakeArray({Call(v_At, Value(), {Add(v_SmokeFront, Value(0.28))}), Add(v_BoardY, Value(0.05)), Value(0.12)}), MakeArray({Call(v_At, Value(), {Add(v_SmokeFront, Value(0.24))}), Add(v_By, Mul(v_Br, Value(0.98))), Value(0.25)}), MakeArray({Call(v_At, Value(), {Add(v_SmokeRear, Value(0.1))}), Add(v_By, Mul(v_Br, Value(1.02))), Value(0.1)})}), Value(6.0)}), MakeArray(Args()), Mul(v_Side, Value(1.33)), Mul(v_Side, Value(1.35)), Value(0.005)});
return Value();
})});
Set(v_A, K_Finish, Get(g_Finishes, K_DarkSteel));
{
Value t233_ = Iter(MakeArray({Value(0.3), Value(1.1)}));
for (size_t t234_ = 0u; t234_ < Length(t233_); ++t234_) {
Value v_Dx = ElementAt(t233_, t234_);
CallMethod(v_A, K_Cylinder, {MakeArray({Call(v_At, Value(), {Add(v_SmokeRear, v_Dx)}), Add(v_By, Mul(v_Br, Value(0.62))), Mul(Mul(v_Side, v_Br), Value(0.76))}), MakeArray({Call(v_At, Value(), {Add(v_SmokeRear, v_Dx)}), Add(v_By, Mul(v_Br, Value(0.7))), Mul(v_Side, Value(1.32))}), Value(0.016), Value(8.0)});
}
}
}
}
}
}
}
Set(v_A, K_Finish, Get(g_Finishes, K_SmokeboxBlack));
CallMethod(v_A, K_Box, {Call(v_At, Value(), {v_CylinderX}), Sub(Sub(v_By, v_Br), Value(0.18)), Value(0.0), Value(1.0), Value(0.75), Value(1.1), Value(0.06)});
Set(v_A, K_Finish, v_BoilerPaint);
CallMethod(v_A, K_Box, {Call(v_At, Value(), {Add(v_CabFront, Value(1.1))}), Sub(v_By, Mul(v_Br, Value(0.62))), Value(0.0), Value(2.2), Mul(v_Br, Value(1.15)), Mul(v_Br, Value(1.86)), Value(0.14)});
Set(v_A, K_Finish, Get(g_Finishes, K_CastSteel));
CallMethod(v_A, K_Box, {Call(v_At, Value(), {Add(v_CabFront, Value(1.0))}), Add(v_R, Value(0.55)), Value(0.0), Value(1.9), Value(0.6), Value(1.0), Value(0.08)});
Set(v_A, K_Finish, (Truthy(Get(v_D, K_Painted)) ? Value(Get(g_Finishes, K_Brass)) : Value(Get(g_Finishes, K_DarkSteel))));
{
Value v_X = Add(v_CabFront, Value(0.35));
for (; Lt(v_X, v_SmokeRear); (v_X = Add(P2{v_X, Value(1.05)}))) {
CallMethod(v_A, K_Lathe, {MakeArray({MakeArray({Sub(v_Br, Value(0.002)), Neg(Value(0.03))}), MakeArray({Add(v_Br, Value(0.007)), Neg(Value(0.027))}), MakeArray({Add(v_Br, Value(0.007)), Value(0.027)}), MakeArray({Sub(v_Br, Value(0.002)), Value(0.03)})}), Value(60.0), S_9, Call(v_At, Value(), {v_X}), v_By, Value(0.0)});
}
}
Set(v_A, K_Finish, Get(g_Finishes, K_SmokeboxBlack));
Value v_Stack = CallMethod(v_S, K_Range, {Value(0.32), Value(0.52)});
CallMethod(v_A, K_Lathe, {MakeArray(SpreadList({{Array_from({MakeObject({{K_length, Value(10.0)}}), MakeFn([=](const Value& Self_, Args A_) mutable -> Value {
Value v__ = A_[0];
Value v_Q = A_[1];
return MakeArray({Add(Value(0.218), Mul(Value(0.17), Pow((Sub(Value(1.0), Div(v_Q, Value(9.0)))), Value(2.4)))), Add(Neg(Value(0.13)), Mul(Div(v_Q, Value(9.0)), Value(0.24)))});
return Value();
})}), true}, {MakeArray({Value(0.215), Sub(v_Stack, Value(0.08))}), false}, {MakeArray({Value(0.228), Sub(v_Stack, Value(0.055))}), false}, {MakeArray({Value(0.254), Sub(v_Stack, Value(0.035))}), false}, {MakeArray({Value(0.266), Sub(v_Stack, Value(0.018))}), false}, {MakeArray({Value(0.262), v_Stack}), false}, {MakeArray({Value(0.236), Add(v_Stack, Value(0.01))}), false}, {MakeArray({Value(0.2), Add(v_Stack, Value(0.002))}), false}, {MakeArray({Value(0.19), Sub(v_Stack, Value(0.25))}), false}, {MakeArray({Value(0.0), Sub(v_Stack, Value(0.25))}), false}})), Value(56.0), S_10, Call(v_At, Value(), {Add(Div((Add(v_SmokeRear, v_SmokeFront)), Value(2.0)), Value(0.05))}), Add(v_By, v_Br), Value(0.0)});
{
Value v_K = Value(0.0);
for (; Lt(v_K, Get(v_D, K_Domes)); PostAdd(v_K, 1.0)) {
{
Value v_X = Call(v_At, Value(), {Sub(P2{Sub(v_SmokeRear, Value(1.25)), Mul(P2{v_K, (Div(P2{(Sub(Sub(v_SmokeRear, v_CabFront), Value(2.4))), Math_max({Value(1.0), Sub(Get(v_D, K_Domes), Value(0.4))})}))})})});
Value v_Dr = (SEq(v_K, Value(0.0)) ? Value(Value(0.36)) : Value(Value(0.32)));
Value v_Tall = (SEq(v_K, Value(0.0)) ? Value(Value(0.42)) : Value(Value(0.34)));
Set(v_A, K_Finish, ((SEq(v_K, Value(0.0)) && Truthy(Get(v_D, K_Painted))) ? Value(Get(g_Finishes, K_Brass)) : Value(v_BoilerPaint)));
Value v_Crown = Array_from({MakeObject({{K_length, Value(15.0)}}), MakeFn([=](const Value& Self_, Args A_) mutable -> Value {
Value v__ = A_[0];
Value v_Q = A_[1];
Value v_T = Mul(Mul(Div(v_Q, Value(14.0)), Value(3.141592653589793)), Value(0.5));
return MakeArray({Mul(P2{v_Dr, Pow(P2{Math_max({Value(0.0), Math_cos({v_T})}), Value(0.7)})}), Mul(P2{v_Tall, (Add(P2{Value(0.4), Mul(P2{Value(0.6), Pow(P2{Math_sin({v_T}), Value(0.92)})})}))})});
return Value();
})});
Value v_Skirt = Array_from({MakeObject({{K_length, Value(9.0)}}), MakeFn([=](const Value& Self_, Args A_) mutable -> Value {
Value v__ = A_[0];
Value v_Q = A_[1];
return MakeArray({Add(v_Dr, Mul(Value(0.15), Pow((Sub(Value(1.0), Div(v_Q, Value(8.0)))), Value(2.2)))), Add(Neg(Value(0.17)), Mul(Div(v_Q, Value(8.0)), Value(0.25)))});
return Value();
})});
CallMethod(v_A, K_Lathe, {MakeArray(SpreadList({{v_Skirt, true}, {v_Crown, true}})), Value(56.0), S_10, v_X, Add(v_By, v_Br), Value(0.0)});
}
}
}
Set(v_A, K_Finish, Get(g_Finishes, K_Brass));
{
Value t235_ = Iter(MakeArray({Neg(Value(0.14)), Value(0.14)}));
for (size_t t236_ = 0u; t236_ < Length(t235_); ++t236_) {
Value v_Z = ElementAt(t235_, t236_);
CallMethod(v_A, K_Lathe, {MakeArray({MakeArray({Value(0.07), Neg(Value(0.05))}), MakeArray({Value(0.055), Value(0.04)}), MakeArray({Value(0.045), Value(0.2)}), MakeArray({Value(0.06), Value(0.22)}), MakeArray({Value(0.055), Value(0.26)}), MakeArray({Value(0.0), Value(0.27)})}), Value(16.0), S_10, Call(v_At, Value(), {Add(v_CabFront, Value(0.75))}), Add(v_By, v_Br), v_Z});
}
}
CallMethod(v_A, K_Lathe, {MakeArray({MakeArray({Value(0.02), Value(0.0)}), MakeArray({Value(0.02), Value(0.14)}), MakeArray({Value(0.045), Value(0.15)}), MakeArray({Value(0.045), Value(0.32)}), MakeArray({Value(0.0), Value(0.35)})}), Value(14.0), S_10, Call(v_At, Value(), {Add(v_CabFront, Value(0.35))}), Add(v_By, v_Br), Value(0.32)});
Value v_Face = Call(v_At, Value(), {v_SmokeFront});
Set(v_A, K_Finish, Get(g_Finishes, K_SmokeboxBlack));
CallMethod(v_A, K_Lathe, {MakeArray({MakeArray({Mul(v_Br, Value(0.84)), Value(0.0)}), MakeArray({Mul(v_Br, Value(0.8)), Value(0.035)}), MakeArray({Mul(v_Br, Value(0.6)), Value(0.12)}), MakeArray({Mul(v_Br, Value(0.3)), Value(0.17)}), MakeArray({Value(0.0), Value(0.185)})}), Value(48.0), S_9, Sub(v_Face, Value(0.02)), v_By, Value(0.0)});
{
Value v_K = Value(0.0);
for (; Lt(v_K, Value(26.0)); PostAdd(v_K, 1.0)) {
CallMethod(v_A, K_Dome, {Add(v_Face, Value(0.0)), Add(P2{v_By, Mul(P2{Mul(P2{Math_cos({Mul(Div(v_K, Value(26.0)), Value(6.2832))}), v_Br}), Value(0.93)})}), Mul(P2{Mul(P2{Math_sin({Mul(Div(v_K, Value(26.0)), Value(6.2832))}), v_Br}), Value(0.93)}), Value(0.02), Value(0.018), Value(1.0), Value(0.0), Value(0.0), Value(6.0), Value(2.0)});
}
}
Set(v_A, K_Finish, Get(g_Finishes, K_Stainless));
{
Value t237_ = Iter(MakeArray({Neg(Value(0.3)), Value(0.3)}));
for (size_t t238_ = 0u; t238_ < Length(t237_); ++t238_) {
Value v_Y = ElementAt(t237_, t238_);
CallMethod(v_A, K_Tube, {CallMethod(MakeArray({Neg(Value(0.72)), Neg(Value(0.5)), Neg(Value(0.25)), Value(0.0), Value(0.25), Value(0.5), Value(0.74), Value(0.86)}), K_map, {MakeFn([=](const Value& Self_, Args A_) mutable -> Value {
Value v_T = A_[0];
return MakeArray({Add(P2{Add(P2{v_Face, Mul(P2{Value(0.175), Math_sqrt({Math_max({Value(0.0), Sub(Value(1.0), Div((Add(Mul(v_T, v_T), Pow((Div(v_Y, v_Br)), Value(2.0)))), Value(0.72)))})})})}), Value(0.004)}), Add(v_By, v_Y), Mul(v_T, v_Br)});
return Value();
})}), Value(0.024), Value(8.0)});
}
}
CallMethod(v_A, K_Lathe, {MakeArray({MakeArray({Mul(v_Br, Value(0.88)), Neg(Value(0.02))}), MakeArray({Mul(v_Br, Value(0.88)), Value(0.022)}), MakeArray({Mul(v_Br, Value(0.84)), Value(0.03)}), MakeArray({Mul(v_Br, Value(0.82)), Value(0.01)})}), Value(56.0), S_9, Sub(v_Face, Value(0.02)), v_By, Value(0.0)});
CallMethod(v_A, K_Cylinder, {MakeArray({Add(v_Face, Value(0.17)), v_By, Value(0.0)}), MakeArray({Add(v_Face, Value(0.25)), v_By, Value(0.0)}), Value(0.03), Value(12.0)});
CallMethod(v_A, K_Cylinder, {MakeArray({Add(v_Face, Value(0.235)), v_By, Value(0.0)}), MakeArray({Add(v_Face, Value(0.235)), Sub(v_By, Value(0.22)), Value(0.08)}), Value(0.012), Value(8.0)});
CallMethod(v_A, K_Cylinder, {MakeArray({Add(v_Face, Value(0.215)), v_By, Value(0.0)}), MakeArray({Add(v_Face, Value(0.215)), Add(v_By, Value(0.14)), Neg(Value(0.18))}), Value(0.012), Value(8.0)});
if (Truthy(Get(v_D, K_Pilot))) {
F_Lamp(Value(), {v_A, MakeArray({Add(v_Face, Value(0.22)), Add(v_By, Mul(v_Br, Value(0.62))), Value(0.0)}), Value(1.0), Value(0.19), Get(g_Finishes, K_LampWhite), Get(g_Finishes, K_BlackEnamel), Value(0.36)});
} else {
{
Value t239_ = Iter(MakeArray({Neg(Value(0.85)), Value(0.0), Value(0.85)}));
for (size_t t240_ = 0u; t240_ < Length(t239_); ++t240_) {
Value v_Z = ElementAt(t239_, t240_);
{
Value v_Seat = (Truthy(v_Z) ? Value(MakeArray({Sub(P2{Call(v_At, Value(), {v_BeamX}), Value(0.08)}), Value(1.52)})) : Value(MakeArray({Sub(v_Face, Value(0.12)), Add(Add(v_By, v_Br), Value(0.16))})));
F_Lamp(Value(), {v_A, MakeArray({GetIndex(v_Seat, Value(0.0)), GetIndex(v_Seat, Value(1.0)), v_Z}), Value(1.0), Value(0.1), Get(g_Finishes, K_LampWhite), Get(g_Finishes, K_BlackEnamel), Value(0.2)});
Set(v_A, K_Finish, Get(g_Finishes, K_BlackEnamel));
CallMethod(v_A, K_Box, {Sub(GetIndex(v_Seat, Value(0.0)), Value(0.09)), Sub(GetIndex(v_Seat, Value(1.0)), Value(0.13)), v_Z, Value(0.16), Value(0.16), Value(0.05), Value(0.008)});
}
}
}
}
Set(v_A, K_Finish, Get(g_Finishes, K_SignalRed));
CallMethod(v_A, K_Box, {Sub(P2{Call(v_At, Value(), {v_BeamX}), Value(0.05)}), Value(1.08), Value(0.0), Value(0.1), Value(0.44), Value(2.62), Value(0.015)});
F_RivetRow(Value(), {v_A, MakeArray({Add(P2{Call(v_At, Value(), {v_BeamX}), Value(0.002)}), Value(1.26), Neg(Value(1.25))}), MakeArray({Add(P2{Call(v_At, Value(), {v_BeamX}), Value(0.002)}), Value(1.26), Value(1.25)}), Value(0.1), MakeArray({Value(1.0), Value(0.0), Value(0.0)})});
F_RivetRow(Value(), {v_A, MakeArray({Add(P2{Call(v_At, Value(), {v_BeamX}), Value(0.002)}), Value(0.91), Neg(Value(1.25))}), MakeArray({Add(P2{Call(v_At, Value(), {v_BeamX}), Value(0.002)}), Value(0.91), Value(1.25)}), Value(0.1), MakeArray({Value(1.0), Value(0.0), Value(0.0)})});
if (Truthy(Get(v_D, K_Pilot))) {
{
Set(v_A, K_Finish, Get(g_Finishes, K_DarkSteel));
{
Value v_K = Neg(Value(8.0));
for (; Le(v_K, Value(8.0)); PostAdd(v_K, 1.0)) {
CallMethod(v_A, K_Cylinder, {MakeArray({Call(v_At, Value(), {v_BeamX}), Value(0.86), Mul(v_K, Value(0.14))}), MakeArray({Add(P2{Call(v_At, Value(), {v_BeamX}), Mul(P2{Value(0.62), (Sub(P2{Value(1.0), Div(P2{Math_abs({v_K}), Value(11.0)})}))})}), Value(0.17), Mul(v_K, Value(0.13))}), Value(0.024), Value(8.0)});
}
}
CallMethod(v_A, K_Tube, {F_RoundedPath(Value(), {MakeArray({MakeArray({Call(v_At, Value(), {v_BeamX}), Value(0.17), Neg(Value(1.12))}), MakeArray({Add(P2{Call(v_At, Value(), {v_BeamX}), Value(0.62)}), Value(0.17), Value(0.0)}), MakeArray({Call(v_At, Value(), {v_BeamX}), Value(0.17), Value(1.12)})}), Value(0.2)}), Value(0.03), Value(8.0)});
}
}
Set(v_A, K_Finish, Get(g_Finishes, K_CastSteel));
CallMethod(v_A, K_Cylinder, {MakeArray({Call(v_At, Value(), {Sub(v_SmokeRear, Value(0.9))}), Sub(v_By, Mul(v_Br, Value(0.35))), Add(v_Br, Value(0.17))}), MakeArray({Call(v_At, Value(), {Sub(v_SmokeRear, Value(0.9))}), Add(v_By, Value(0.08)), Add(v_Br, Value(0.17))}), Value(0.13), Value(18.0)});
CallMethod(v_A, K_Cylinder, {MakeArray({Call(v_At, Value(), {Sub(v_SmokeRear, Value(0.9))}), Sub(Sub(v_By, Mul(v_Br, Value(0.35))), Value(0.52)), Add(v_Br, Value(0.17))}), MakeArray({Call(v_At, Value(), {Sub(v_SmokeRear, Value(0.9))}), Sub(Sub(v_By, Mul(v_Br, Value(0.35))), Value(0.1)), Add(v_Br, Value(0.17))}), Value(0.15), Value(18.0)});
Set(v_A, K_Finish, ([&]() -> Value { Value o_ = NewObject(); Assign(o_, Get(g_Finishes, K_InteriorTimber)); Set(o_, K_Occlusion, Value(0.5)); return o_; }()));
CallMethod(v_A, K_Box, {Call(v_At, Value(), {Div((Add(v_CabFront, v_CabRear)), Value(2.0))}), Value(1.5), Value(0.0), Value(2.0), Value(0.06), Value(2.6)});
Set(v_A, K_Finish, ([&]() -> Value { Value o_ = NewObject(); Assign(o_, Get(g_Finishes, K_BlackEnamel)); Set(o_, K_Occlusion, Value(0.5)); return o_; }()));
CallMethod(v_A, K_Lathe, {MakeArray({MakeArray({Value(0.0), Neg(Value(0.22))}), MakeArray({Mul(v_Br, Value(0.6)), Neg(Value(0.22))}), MakeArray({Mul(v_Br, Value(0.86)), Neg(Value(0.16))}), MakeArray({Mul(v_Br, Value(0.9)), Value(0.05)})}), Value(40.0), S_9, Sub(P2{Call(v_At, Value(), {v_CabFront}), Value(0.12)}), Sub(v_By, Value(0.35)), Value(0.0)});
Set(v_A, K_Finish, Get(g_Finishes, K_Brass));
{
Value t241_ = Iter(MakeArray({MakeArray({Value(0.45), Neg(Value(0.3))}), MakeArray({Value(0.5), Value(0.0)}), MakeArray({Value(0.45), Value(0.3)}), MakeArray({Value(0.12), Neg(Value(0.5))}), MakeArray({Value(0.12), Value(0.5)})}));
for (size_t t242_ = 0u; t242_ < Length(t241_); ++t242_) {
Value t243_ = ElementAt(t241_, t242_);
Value v_Dy = GetIndex(t243_, Value(0.0));
Value v_Dz = GetIndex(t243_, Value(1.0));
CallMethod(v_A, K_Lathe, {MakeArray({MakeArray({Value(0.08), Value(0.0)}), MakeArray({Value(0.09), Neg(Value(0.04))}), MakeArray({Value(0.07), Neg(Value(0.05))}), MakeArray({Value(0.0), Neg(Value(0.05))})}), Value(18.0), S_9, Sub(P2{Call(v_At, Value(), {v_CabFront}), Value(0.35)}), Add(Sub(v_By, Value(0.35)), v_Dy), v_Dz});
}
}
{
Value t244_ = Iter(MakeArray({MakeArray({Value(0.3), Neg(Value(0.18))}), MakeArray({Neg(Value(0.1)), Value(0.35)}), MakeArray({Value(0.0), Neg(Value(0.4))})}));
for (size_t t245_ = 0u; t245_ < Length(t244_); ++t245_) {
Value t246_ = ElementAt(t244_, t245_);
Value v_Dy = GetIndex(t246_, Value(0.0));
Value v_Dz = GetIndex(t246_, Value(1.0));
CallMethod(v_A, K_Cylinder, {MakeArray({Sub(P2{Call(v_At, Value(), {v_CabFront}), Value(0.34)}), Add(Sub(v_By, Value(0.35)), v_Dy), v_Dz}), MakeArray({Sub(P2{Call(v_At, Value(), {v_CabFront}), Value(0.52)}), Add(Sub(v_By, Value(0.3)), v_Dy), v_Dz}), Value(0.016), Value(8.0)});
}
}
Set(v_A, K_Finish, ([&]() -> Value { Value o_ = NewObject(); Assign(o_, Get(g_Finishes, K_Timber)); Set(o_, K_Occlusion, Value(0.5)); return o_; }()));
{
Value t247_ = Iter(MakeArray({Neg(Value(1.0)), Value(1.0)}));
for (size_t t248_ = 0u; t248_ < Length(t247_); ++t248_) {
Value v_Z = ElementAt(t247_, t248_);
CallMethod(v_A, K_Box, {Sub(P2{Call(v_At, Value(), {v_CabFront}), Value(0.85)}), Value(2.02), Mul(v_Z, Value(1.05)), Value(0.5), Value(0.08), Value(0.44), Value(0.02)});
}
}
{
Value t249_ = Iter(MakeArray({Neg(Value(1.0)), Value(1.0)}));
for (size_t t250_ = 0u; t250_ < Length(t249_); ++t250_) {
Value v_Side = ElementAt(t249_, t250_);
{
F_VerticalGrab(Value(), {v_A, Add(P2{Call(v_At, Value(), {v_CabRear}), Value(0.07)}), Value(1.5), Value(2.9), Mul(v_Side, (Div(v_CabWidth, Value(2.0)))), v_Side, Get(g_Finishes, K_Stainless)});
F_Handrail(Value(), {v_A, MakeArray({MakeArray({Sub(P2{Call(v_At, Value(), {v_CabRear}), Value(0.02)}), Value(1.4), Mul(v_Side, Value(1.3))}), MakeArray({Sub(P2{Call(v_At, Value(), {v_CabRear}), Value(0.02)}), Value(0.62), Mul(v_Side, Value(1.32))})}), Value(0.014)});
{
Value t251_ = Iter(MakeArray({Value(0.62), Value(0.95)}));
for (size_t t252_ = 0u; t252_ < Length(t251_); ++t252_) {
Value v_Y = ElementAt(t251_, t252_);
CallMethod(v_A, K_Box, {Add(P2{Call(v_At, Value(), {v_CabRear}), Value(0.05)}), v_Y, Mul(v_Side, Value(1.28)), Value(0.34), Value(0.03), Value(0.24)});
}
}
}
}
}
return Value();
})}});
return Value();
}

static Value F_SteamTender(const Value& This, Args A_)
{
Value v_D = A_[0];
Value v_Big = A_[1];
Value v_L = Get(v_D, K_TenderLength);
Value v_Bunker = Mul(v_L, Value(0.56));
Value v_Bx = Sub(Sub(Div(v_L, Value(2.0)), Div(v_Bunker, Value(2.0))), Value(0.25));
Value v_Hull = MakeObject({{K_CentreX, Value(0.0)}, {K_Length, Sub(v_L, Value(0.12))}, {K_Section, MakeObject({{K_Category, S_44}, {K_Width, Value(2.9)}, {K_FloorY, Value(1.2)}, {K_RoofY, Value(3.02)}, {K_SillInset, Value(0.02)}, {K_SillRadius, Value(0.06)}, {K_CantInset, Value(0.02)}, {K_CantrailY, Value(2.9)}, {K_RoofExponent, Value(16.0)}})}, {K_Front, MakeObject({{K_Style, S_59}, {K_Reach, Value(0.06)}})}, {K_Rear, MakeObject({{K_Style, S_59}, {K_Reach, Value(0.06)}})}, {K_Apertures, MakeArray({MakeObject({{K_Plane, S_68}, {K_Pane, S_40}, {K_U, v_Bx}, {K_V, Value(0.0)}, {K_HalfU, Div(v_Bunker, Value(2.0))}, {K_HalfV, Value(1.2)}, {K_Radius, Value(0.12)}, {K_Depth, Value(0.03)}, {K_Trim, MakeObject({{K_Reach, Value(0.05)}, {K_Height, Value(0.035)}, {K_Finish, Get(g_Finishes, K_BlackEnamel)}})}})})}, {K_Reliefs, MakeArray(Args())}, {K_SkinFinish, Get(g_Finishes, K_Paint)}, {K_LinerFinish, Get(g_Finishes, K_CastSteel)}, {K_Thickness, Value(0.04)}, {K_RibPitch, Value(0.8)}, {K_GlassLoss, Value(0.0)}});
return MakeObject({{K_Label, S_69}, {K_Length, v_L}, {K_HalfWidth, Value(1.45)}, {K_SillY, Value(1.2)}, {K_RoofY, Value(3.02)}, {K_Hulls, MakeArray({v_Hull})}, {K_RunningGear, CallMethod(MakeArray({Sub(Div(v_L, Value(2.0)), Value(1.75)), Add(Div(Neg(v_L), Value(2.0)), Value(1.75))}), K_map, {MakeFn([=](const Value& Self_, Args A_) mutable -> Value {
Value v_X = A_[0];
return (MakeObject({{K_X, v_X}, {K_Name, Get(v_D, K_TenderBogie)}}));
return Value();
})})}, {K_AnchorX, MakeArray({Sub(Div(v_L, Value(2.0)), Value(1.75)), Add(Div(Neg(v_L), Value(2.0)), Value(1.75))})}, {K_LiveryPattern, Value(0.0)}, {K_Couplings, MakeObject({{K_Front, S_65}, {K_Rear, Get(v_D, K_Coupling)}})}, {K_Gangway, MakeObject({{K_Name, S_66}, {K_Width, Value(0.0)}, {K_FloorY, Value(0.0)}, {K_RoofY, Value(0.0)}})}, {K_WireContact, Value(false)}, {K_Lettering, MakeArray({MakeObject({{K_Category, S_70}, {K_X, Value(0.0)}, {K_Y, Value(2.15)}, {K_Height, (Truthy(v_Big) ? Value(Value(0.42)) : Value(Value(0.34)))}, {K_Side, Value(0.0)}}), MakeObject({{K_Category, S_71}, {K_X, Mul(Neg(v_L), Value(0.3))}, {K_Y, Value(1.38)}, {K_Height, Value(0.06)}, {K_Side, Value(0.0)}})})}, {K_Fit, MakeFn([=](const Value& This, Args A_) mutable -> Value {
Value v_A = A_[0];
Value v__Glass = A_[1];
Value v__Hulls = A_[2];
Value v_S = A_[3];
F_Heap(Value(), {v_A, Add(Sub(v_Bx, Div(v_Bunker, Value(2.0))), Value(0.03)), Sub(Add(v_Bx, Div(v_Bunker, Value(2.0))), Value(0.03)), Value(1.18), Value(2.72), CallMethod(v_S, K_Range, {Value(0.42), Value(0.75)}), Get(g_Finishes, K_Coal), Value(0.13), CallMethod(v_S, K_Integer, {Value(0.0), Value(999.0)})});
Set(v_A, K_Finish, Get(g_Finishes, K_BlackEnamel));
CallMethod(v_A, K_Box, {Value(0.0), Value(1.08), Value(0.0), v_L, Value(0.22), Value(2.5), Value(0.02)});
{
Value t253_ = Iter(MakeArray({Neg(Value(1.0)), Value(1.0)}));
for (size_t t254_ = 0u; t254_ < Length(t253_); ++t254_) {
Value v_Side = ElementAt(t253_, t254_);
{
Set(v_A, K_Finish, Get(g_Finishes, K_Paint));
{
Value t255_ = Iter(MakeArray({Value(1.32), Value(2.86)}));
for (size_t t256_ = 0u; t256_ < Length(t255_); ++t256_) {
Value v_Y = ElementAt(t255_, t256_);
F_RivetRow(Value(), {v_A, MakeArray({Add(Div(Neg(v_L), Value(2.0)), Value(0.2)), v_Y, Mul(v_Side, Value(1.447))}), MakeArray({Sub(Div(v_L, Value(2.0)), Value(0.2)), v_Y, Mul(v_Side, Value(1.447))}), Value(0.095), MakeArray({Value(0.0), Value(0.0), v_Side})});
}
}
{
Value v_X = Add(Div(Neg(v_L), Value(2.0)), Value(0.25));
for (; Lt(v_X, Div(v_L, Value(2.0))); (v_X = Add(P2{v_X, Div((Sub(v_L, Value(0.5))), Value(4.0))}))) {
F_RivetRow(Value(), {v_A, MakeArray({v_X, Value(1.4), Mul(v_Side, Value(1.449))}), MakeArray({v_X, Value(2.8), Mul(v_Side, Value(1.449))}), Value(0.095), MakeArray({Value(0.0), Value(0.0), v_Side})});
}
}
F_Handrail(Value(), {v_A, MakeArray({MakeArray({Add(Div(Neg(v_L), Value(2.0)), Value(0.3)), Value(3.02), Mul(v_Side, Value(1.32))}), MakeArray({Add(Div(Neg(v_L), Value(2.0)), Value(0.3)), Value(3.3), Mul(v_Side, Value(1.32))}), MakeArray({Sub(Sub(v_Bx, Div(v_Bunker, Value(2.0))), Value(0.1)), Value(3.3), Mul(v_Side, Value(1.32))}), MakeArray({Sub(Sub(v_Bx, Div(v_Bunker, Value(2.0))), Value(0.1)), Value(3.02), Mul(v_Side, Value(1.32))})}), Value(0.016)});
{
Value t257_ = Iter(MakeArray({Neg(Value(1.0)), Value(1.0)}));
for (size_t t258_ = 0u; t258_ < Length(t257_); ++t258_) {
Value v_E = ElementAt(t257_, t258_);
F_VerticalGrab(Value(), {v_A, Mul(v_E, (Sub(Div(v_L, Value(2.0)), Value(0.1)))), Value(1.4), Value(2.7), Mul(v_Side, Value(1.45)), v_Side});
}
}
}
}
}
Set(v_A, K_Finish, Get(g_Finishes, K_BlackEnamel));
CallMethod(v_A, K_Lathe, {MakeArray({MakeArray({Value(0.36), Value(0.0)}), MakeArray({Value(0.36), Value(0.15)}), MakeArray({Value(0.39), Value(0.16)}), MakeArray({Value(0.39), Value(0.2)}), MakeArray({Value(0.2), Value(0.24)}), MakeArray({Value(0.0), Value(0.25)})}), Value(32.0), S_10, Add(Div(Neg(v_L), Value(2.0)), Value(1.1)), Value(3.0), Value(0.0)});
Set(v_A, K_Finish, Get(g_Finishes, K_DarkSteel));
{
Value t259_ = Iter(MakeArray({Neg(Value(0.2)), Value(0.2)}));
for (size_t t260_ = 0u; t260_ < Length(t259_); ++t260_) {
Value v_Z = ElementAt(t259_, t260_);
CallMethod(v_A, K_Cylinder, {MakeArray({Sub(Div(Neg(v_L), Value(2.0)), Value(0.09)), Value(1.2), Add(v_Z, Value(0.7))}), MakeArray({Sub(Div(Neg(v_L), Value(2.0)), Value(0.09)), Value(3.2), Add(v_Z, Value(0.7))}), Value(0.017), Value(8.0)});
}
}
{
Value v_Y = Value(1.35);
for (; Lt(v_Y, Value(3.1)); (v_Y = Add(P2{v_Y, Value(0.29)}))) {
CallMethod(v_A, K_Cylinder, {MakeArray({Sub(Div(Neg(v_L), Value(2.0)), Value(0.09)), v_Y, Value(0.5)}), MakeArray({Sub(Div(Neg(v_L), Value(2.0)), Value(0.09)), v_Y, Value(0.9)}), Value(0.013), Value(8.0)});
}
}
F_Lamp(Value(), {v_A, MakeArray({Sub(Div(Neg(v_L), Value(2.0)), Value(0.02)), Value(2.6), Neg(Value(0.8))}), Neg(Value(1.0)), Value(0.09), Get(g_Finishes, K_LampRed), Get(g_Finishes, K_BlackEnamel)});
return Value();
})}});
return Value();
}

static Value F_Ladder(const Value& This, Args A_)
{
Value v_A = A_[0];
Value v_X = A_[1];
Value v_Low = A_[2];
Value v_High = A_[3];
Value v_Z = A_[4];
Value v_Side = A_[5];
Value v_Width = A_[6];
if (IsUndef(v_Width)) v_Width = Value(0.4);
Set(v_A, K_Finish, Get(g_Finishes, K_DarkSteel));
{
Value t261_ = Iter(MakeArray({Neg(Value(1.0)), Value(1.0)}));
for (size_t t262_ = 0u; t262_ < Length(t261_); ++t262_) {
Value v_E = ElementAt(t261_, t262_);
CallMethod(v_A, K_Box, {Add(v_X, Div(Mul(v_E, v_Width), Value(2.0))), Div((Add(v_Low, v_High)), Value(2.0)), Add(v_Z, Mul(v_Side, Value(0.07))), Value(0.03), Sub(v_High, v_Low), Value(0.014), Value(0.003)});
}
}
{
Value v_Y = Add(v_Low, Value(0.12));
for (; Lt(v_Y, v_High); (v_Y = Add(P2{v_Y, Value(0.31)}))) {
CallMethod(v_A, K_Cylinder, {MakeArray({Sub(v_X, Div(v_Width, Value(2.0))), v_Y, Add(v_Z, Mul(v_Side, Value(0.07)))}), MakeArray({Add(v_X, Div(v_Width, Value(2.0))), v_Y, Add(v_Z, Mul(v_Side, Value(0.07)))}), Value(0.012), Value(7.0)});
}
}
return Value();
}

static Value F_CentreSill(const Value& This, Args A_)
{
Value v_A = A_[0];
Value v_L = A_[1];
Value v_Y = A_[2];
Set(v_A, K_Finish, Get(g_Finishes, K_Underbody));
{
Value t263_ = Iter(MakeArray({Neg(Value(0.17)), Value(0.17)}));
for (size_t t264_ = 0u; t264_ < Length(t263_); ++t264_) {
Value v_Z = ElementAt(t263_, t264_);
CallMethod(v_A, K_Box, {Value(0.0), Sub(v_Y, Value(0.2)), v_Z, Sub(v_L, Value(0.1)), Value(0.36), Value(0.04)});
}
}
CallMethod(v_A, K_Box, {Value(0.0), Sub(v_Y, Value(0.03)), Value(0.0), Sub(v_L, Value(0.1)), Value(0.03), Value(0.62)});
{
Value v_X = Add(Div(Neg(v_L), Value(2.0)), Value(0.8));
for (; Lt(v_X, Sub(Div(v_L, Value(2.0)), Value(0.5))); (v_X = Add(P2{v_X, Value(1.3)}))) {
CallMethod(v_A, K_Box, {v_X, Sub(v_Y, Value(0.12)), Value(0.0), Value(0.07), Value(0.2), Value(2.5)});
}
}
Set(v_A, K_Finish, Get(g_Finishes, K_CastSteel));
CallMethod(v_A, K_Lathe, {MakeArray({MakeArray({Value(0.0), Value(0.0)}), MakeArray({Value(0.13), Value(0.03)}), MakeArray({Value(0.16), Value(0.1)}), MakeArray({Value(0.16), Value(0.62)}), MakeArray({Value(0.13), Value(0.69)}), MakeArray({Value(0.0), Value(0.72)})}), Value(20.0), S_9, Value(0.5), Sub(v_Y, Value(0.52)), Value(0.55)});
CallMethod(v_A, K_Lathe, {MakeArray({MakeArray({Value(0.0), Value(0.0)}), MakeArray({Value(0.12), Value(0.0)}), MakeArray({Value(0.13), Value(0.03)}), MakeArray({Value(0.13), Value(0.35)}), MakeArray({Value(0.0), Value(0.4)})}), Value(18.0), S_9, Neg(Value(0.8)), Sub(v_Y, Value(0.48)), Neg(Value(0.5))});
CallMethod(v_A, K_Cylinder, {MakeArray({Neg(Value(0.8)), Sub(v_Y, Value(0.48)), Neg(Value(0.5))}), MakeArray({Add(Div(Neg(v_L), Value(2.0)), Value(1.8)), Sub(v_Y, Value(0.5)), Neg(Value(0.1))}), Value(0.018), Value(7.0)});
CallMethod(v_A, K_Cylinder, {MakeArray({Add(Div(Neg(v_L), Value(2.0)), Value(0.2)), Sub(v_Y, Value(0.32)), Value(0.4)}), MakeArray({Sub(Div(v_L, Value(2.0)), Value(0.2)), Sub(v_Y, Value(0.32)), Value(0.4)}), Value(0.021), Value(7.0)});
return Value();
}

static Value F_HandBrake(const Value& This, Args A_)
{
Value v_A = A_[0];
Value v_X = A_[1];
Value v_Y = A_[2];
Value v_Z = A_[3];
Value v_D = A_[4];
Set(v_A, K_Finish, Get(g_Finishes, K_DarkSteel));
CallMethod(v_A, K_Lathe, {MakeArray({MakeArray({Value(0.21), Value(0.0)}), MakeArray({Value(0.225), Mul(Value(0.012), v_D)}), MakeArray({Value(0.24), Value(0.0)}), MakeArray({Value(0.225), Mul(Neg(Value(0.012)), v_D)}), MakeArray({Value(0.21), Value(0.0)})}), Value(28.0), S_9, Add(v_X, Mul(v_D, Value(0.1))), v_Y, v_Z});
{
Value v_K = Value(0.0);
for (; Lt(v_K, Value(3.0)); PostAdd(v_K, 1.0)) {
CallMethod(v_A, K_Within, {F_PlaceAt(Value(), {Add(v_X, Mul(v_D, Value(0.1))), v_Y, v_Z, Value(0.0), Value(0.0), Div(Mul(v_K, Value(3.141592653589793)), Value(3.0))}), MakeFn([=](const Value& Self_, Args A_) mutable -> Value {
return CallMethod(v_A, K_Box, {Value(0.0), Value(0.0), Value(0.0), Value(0.014), Value(0.43), Value(0.026), Value(0.004)});
return Value();
})});
}
}
CallMethod(v_A, K_Cylinder, {MakeArray({v_X, v_Y, v_Z}), MakeArray({Add(v_X, Mul(v_D, Value(0.1))), v_Y, v_Z}), Value(0.024), Value(9.0)});
return Value();
}

static Value F_WagonShell(const Value& This, Args A_)
{
Value v_Label = A_[0];
Value v_L = A_[1];
Value v_HalfWidth = A_[2];
Value v_SillY = A_[3];
Value v_RoofY = A_[4];
Value v_Hulls = A_[5];
Value v_D = A_[6];
Value v_Lettering = A_[7];
Value v_Fit = A_[8];
Value v_Inset = Math_min({Value(2.3), Mul(v_L, Value(0.19))});
return MakeObject({{K_Label, v_Label}, {K_Length, v_L}, {K_HalfWidth, v_HalfWidth}, {K_SillY, v_SillY}, {K_RoofY, v_RoofY}, {K_Hulls, v_Hulls}, {K_RunningGear, CallMethod(MakeArray({Sub(Div(v_L, Value(2.0)), v_Inset), Add(Div(Neg(v_L), Value(2.0)), v_Inset)}), K_map, {MakeFn([=](const Value& Self_, Args A_) mutable -> Value {
Value v_X = A_[0];
return (MakeObject({{K_X, v_X}, {K_Name, Get(v_D, K_Bogie)}}));
return Value();
})})}, {K_AnchorX, MakeArray({Sub(Div(v_L, Value(2.0)), v_Inset), Add(Div(Neg(v_L), Value(2.0)), v_Inset)})}, {K_Couplings, MakeObject({{K_Front, Get(v_D, K_Coupling)}, {K_Rear, Get(v_D, K_Coupling)}})}, {K_Gangway, MakeObject({{K_Name, S_66}, {K_Width, Value(0.0)}, {K_FloorY, Value(0.0)}, {K_RoofY, Value(0.0)}})}, {K_WireContact, Value(false)}, {K_Lettering, v_Lettering}, {K_Fit, v_Fit}});
return Value();
}

static Value F_RoofFans(const Value& This, Args A_)
{
Value v_A = A_[0];
Value v_Y = A_[1];
Value v_Places2 = A_[2];
Value v_R = A_[3];
{
Value t303_ = Iter(v_Places2);
for (size_t t304_ = 0u; t304_ < Length(t303_); ++t304_) {
Value v_X = ElementAt(t303_, t304_);
F_FanGrille(Value(), {v_A, v_X, v_Y, Value(0.0), v_R});
}
}
return Value();
}

static Value F_CabUnitDiesel(const Value& This, Args A_)
{
Value v_D = A_[0];
Value v_Booster = A_[1];
Value v_G = ([&]() -> Value { Value o_ = NewObject(); Assign(o_, Get(v_D, K_Genes)); Set(o_, K_SillY, Value(0.94)); Set(o_, K_RoofY, Value(4.2)); Set(o_, K_CantrailY, Value(3.36)); Set(o_, K_FloorY, Value(1.36)); Set(o_, K_RoofExponent, Value(2.3)); Set(o_, K_WindowRadius, Value(0.27)); Set(o_, K_WindowWidth, Value(0.54)); Set(o_, K_WindowPitch, Value(3.1)); Set(o_, K_WindowLow, Value(2.2)); Set(o_, K_WindowHigh, Value(2.74)); Set(o_, K_WindowArch, Value(0.0)); Set(o_, K_Reliefs, MakeFn([=](const Value& Self_, Args A_) mutable -> Value {
return MakeArray(Args());
return Value();
})); return o_; }());
Value v_L = (Truthy(v_Booster) ? Value(Value(15.2)) : Value(Value(16.4)));
return F_PassengerBody(Value(), {v_G, MakeObject({{K_Label, (Truthy(v_Booster) ? Value(S_79) : Value(S_80))}, {K_Length, v_L}, {K_Front, (Truthy(v_Booster) ? Value(MakeObject({{K_Style, S_59}, {K_Reach, Value(0.12)}})) : Value(MakeObject({{K_Style, S_49}, {K_Reach, Value(3.3)}})))}, {K_Rear, MakeObject({{K_Style, S_59}, {K_Reach, Value(0.12)}})}, {K_Doors, MakeArray({MakeObject({{K_X, (Truthy(v_Booster) ? Value(Mul(v_L, Value(0.3))) : Value(Sub(Div(v_L, Value(2.0)), Value(4.75))))}, {K_Width, Value(0.68)}}), MakeObject({{K_X, Mul(Neg(v_L), Value(0.38))}, {K_Width, Value(0.68)}})})}, {K_Bogie, S_81}, {K_BogieX, MakeArray({Sub(Div(v_L, Value(2.0)), ((Truthy(v_Booster) ? Value(Value(2.9)) : Value(Value(3.7))))), Add(Div(Neg(v_L), Value(2.0)), Value(2.9))})}, {K_Couplings, MakeObject({{K_Front, S_56}, {K_Rear, S_56}})}, {K_Gangway, (Truthy(v_Booster) ? Value(S_82) : Value(S_82))}, {K_CabFront, Value(!Truthy(v_Booster))}, {K_CabRear, Value(false)}, {K_Layout, S_35}, {K_Windshield, MakeObject({{K_Low, Value(3.12)}, {K_High, Value(3.68)}, {K_Split, Value(2.0)}, {K_Margin, Value(0.42)}, {K_Taper, Value(0.0)}})}, {K_Skirted, Value(false)}, {K_Lettering, MakeArray({MakeObject({{K_Category, S_70}, {K_X, Neg(Value(0.5))}, {K_Y, Value(3.02)}, {K_Height, Value(0.32)}, {K_Side, Value(0.0)}}), MakeObject({{K_Category, S_67}, {K_X, Mul(Neg(v_L), Value(0.44))}, {K_Y, Value(1.66)}, {K_Height, Value(0.2)}, {K_Side, Value(0.0)}})})}, {K_Extra, MakeFn([=](const Value& This, Args A_) mutable -> Value {
Value v_A = A_[0];
F_RoofFans(Value(), {v_A, Value(4.2), MakeArray({Neg(Value(1.2)), Neg(Value(2.35)), Neg(Value(3.5)), Neg(Value(4.65))}), Value(0.45)});
Set(v_A, K_Finish, Get(g_Finishes, K_DarkSteel));
{
Value t305_ = Iter(MakeArray({Value(0.6), Value(1.6)}));
for (size_t t306_ = 0u; t306_ < Length(t305_); ++t306_) {
Value v_X = ElementAt(t305_, t306_);
CallMethod(v_A, K_Box, {v_X, Value(4.27), Value(0.0), Value(0.62), Value(0.17), Value(0.24), Value(0.03)});
}
}
{
Value t307_ = Iter(MakeArray({Neg(Value(1.0)), Value(1.0)}));
for (size_t t308_ = 0u; t308_ < Length(t307_); ++t308_) {
Value v_Side = ElementAt(t307_, t308_);
{
F_LouvreBank(Value(), {v_A, Mul(Neg(v_L), Value(0.13)), Value(2.95), Mul(v_Side, (Add(Div(Get(v_G, K_Width), Value(2.0)), Value(0.008)))), v_Side, Value(3.4), Value(0.36), Get(g_Finishes, K_Stainless)});
Set(v_A, K_Finish, Get(g_Finishes, K_Underbody));
CallMethod(v_A, K_Box, {Neg(Value(0.2)), Value(0.62), Mul(v_Side, Value(0.86)), Value(3.2), Value(0.56), Value(0.8), Value(0.09)});
if (!Truthy(v_Booster)) {
{
{
Value v_K = Value(0.0);
for (; Lt(v_K, Value(4.0)); PostAdd(v_K, 1.0)) {
CallMethod(v_A, K_Box, {Add(Sub(Div(v_L, Value(2.0)), Value(2.55)), Mul(v_K, Value(0.0))), Add(Value(1.3), Mul(v_K, Value(0.36))), Mul(v_Side, (Sub(Sub(Div(Get(v_G, K_Width), Value(2.0)), Value(0.12)), Mul(v_K, Value(0.02))))), Value(0.34), Value(0.035), Value(0.1), Value(0.01)});
}
}
F_Handrail(Value(), {v_A, MakeArray({MakeArray({Sub(Div(v_L, Value(2.0)), Value(1.95)), Value(3.0), Mul(v_Side, Value(0.86))}), MakeArray({Sub(Div(v_L, Value(2.0)), Value(1.2)), Value(2.84), Mul(v_Side, Value(0.68))}), MakeArray({Sub(Div(v_L, Value(2.0)), Value(0.65)), Value(2.62), Mul(v_Side, Value(0.5))})}), Value(0.015), Get(g_Finishes, K_Stainless)});
Set(v_A, K_Finish, Get(g_Finishes, K_Brass));
{
Value v_K = Value(0.0);
for (; Lt(v_K, Value(3.0)); PostAdd(v_K, 1.0)) {
CallMethod(v_A, K_Lathe, {MakeArray({MakeArray({Value(0.02), Value(0.0)}), MakeArray({Value(0.026), Value(0.2)}), MakeArray({Value(0.07), Value(0.32)})}), Value(14.0), S_9, Sub(Div(v_L, Value(2.0)), Value(4.0)), Value(4.24), Mul(v_Side, (Add(Value(0.2), Mul(v_K, Value(0.12)))))});
}
}
CallMethod(v_A, K_Box, {Sub(Div(v_L, Value(2.0)), Value(3.95)), Value(4.18), Mul(v_Side, Value(0.32)), Value(0.07), Value(0.13), Value(0.42), Value(0.01)});
}
}
}
}
}
if (!Truthy(v_Booster)) {
{
Set(v_A, K_Finish, Get(g_Finishes, K_PaintedSteel));
CallMethod(v_A, K_Prism, {F_FilletOutline(Value(), {MakeArray({MakeArray({Sub(Div(v_L, Value(2.0)), Value(0.75)), Value(0.96), Value(0.03)}), MakeArray({Sub(Div(v_L, Value(2.0)), Value(0.3)), Value(0.96), Value(0.05)}), MakeArray({Sub(Div(v_L, Value(2.0)), Value(0.12)), Value(0.2), Value(0.04)}), MakeArray({Sub(Div(v_L, Value(2.0)), Value(0.5)), Value(0.2), Value(0.03)})}), Value(4.0)}), MakeArray(Args()), Neg(Value(1.3)), Value(1.3), Value(0.02)});
}
}
return Value();
})}})});
return Value();
}

static Value F_HoodDiesel(const Value& This, Args A_)
{
Value v_D = A_[0];
Value v_S = A_[1];
Value v_L = CallMethod(v_S, K_Range, {Value(16.4), Value(19.4)});
Value v_Deck = Value(1.52);
Value v_CabX = Mul(P2{v_L, CallMethod(v_S, K_Range, {Value(0.17), Value(0.24)})});
Value v_CabLength = Value(2.3);
Value v_Hood = CallMethod(v_S, K_Range, {Value(3.75), Value(3.95)});
Value v_ShortHigh = (Truthy(CallMethod(v_S, K_Chance, {Value(0.4)})) ? Value(v_Hood) : Value(CallMethod(v_S, K_Range, {Value(2.75), Value(3.0)})));
Value v_CabRoof = CallMethod(v_S, K_Range, {Value(4.25), Value(4.5)});
Value v_Box = MakeFn([=](const Value& Self_, Args A_) mutable -> Value {
Value v_X0 = A_[0];
Value v_X1 = A_[1];
Value v_W = A_[2];
Value v_Floor = A_[3];
Value v_Roof = A_[4];
Value v_Extra = A_[5];
Value v_Round = A_[6];
if (IsUndef(v_Round)) v_Round = Value(0.16);
return (([&]() -> Value { Value o_ = NewObject(); Set(o_, K_CentreX, Div((Add(v_X0, v_X1)), Value(2.0))); Set(o_, K_Length, Sub(Sub(v_X1, v_X0), Value(0.2))); Set(o_, K_Section, MakeObject({{K_Category, S_44}, {K_Width, v_W}, {K_FloorY, v_Floor}, {K_RoofY, v_Roof}, {K_SillInset, Value(0.0)}, {K_SillRadius, Value(0.02)}, {K_CantInset, Value(0.0)}, {K_CantrailY, Sub(v_Roof, v_Round)}, {K_RoofExponent, Value(3.4)}})); Set(o_, K_Front, MakeObject({{K_Style, S_59}, {K_Reach, Value(0.1)}})); Set(o_, K_Rear, MakeObject({{K_Style, S_59}, {K_Reach, Value(0.1)}})); Set(o_, K_Apertures, MakeArray(Args())); Set(o_, K_Reliefs, MakeArray(Args())); Set(o_, K_SkinFinish, Get(g_Finishes, K_Paint)); Set(o_, K_LinerFinish, Get(g_Finishes, K_InteriorPanel)); Set(o_, K_Thickness, Value(0.05)); Set(o_, K_RibPitch, Value(0.8)); Set(o_, K_GlassLoss, Value(0.0)); Assign(o_, v_Extra); return o_; }()));
return Value();
});
Value v_Rear = Sub(v_CabX, Div(v_CabLength, Value(2.0)));
Value v_Front = Add(v_CabX, Div(v_CabLength, Value(2.0)));
Value v_Rubber = MakeObject({{K_Reach, Value(0.03)}, {K_Height, Value(0.008)}, {K_Finish, Get(g_Finishes, K_Rubber)}});
Value v_CabWindows = MakeArray(SpreadList({{CallMethod(MakeArray({S_36, S_37}), K_flatMap, {MakeFn([=](const Value& Self_, Args A_) mutable -> Value {
Value v_Plane = A_[0];
return CallMethod(MakeArray({Neg(Value(0.48)), Value(0.42)}), K_map, {MakeFn([=](const Value& Self_, Args A_) mutable -> Value {
Value v_Off = A_[0];
return (MakeObject({{K_Plane, v_Plane}, {K_Pane, S_39}, {K_U, Add(v_CabX, v_Off)}, {K_V, Value(3.42)}, {K_HalfU, Value(0.37)}, {K_HalfV, Value(0.36)}, {K_Radius, Value(0.07)}, {K_Depth, Value(0.02)}, {K_Trim, v_Rubber}}));
return Value();
})});
return Value();
})}), true}, {CallMethod(MakeArray({MakeArray({S_41, v_ShortHigh}), MakeArray({S_42, v_Hood})}), K_flatMap, {MakeFn([=](const Value& Self_, Args A_) mutable -> Value {
Value t309_ = A_[0];
Value v_Plane = GetIndex(t309_, Value(0.0));
Value v_Low = GetIndex(t309_, Value(1.0));
return CallMethod(MakeArray({Neg(Value(1.0)), Value(1.0)}), K_map, {MakeFn([=](const Value& Self_, Args A_) mutable -> Value {
Value v_E = A_[0];
return (MakeObject({{K_Plane, v_Plane}, {K_Pane, S_39}, {K_U, Mul(v_E, ((Lt(v_Low, Value(3.2)) ? Value(Value(0.72)) : Value(Value(1.17)))))}, {K_V, (Lt(v_Low, Value(3.2)) ? Value(Value(3.52)) : Value(Value(3.36)))}, {K_HalfU, (Lt(v_Low, Value(3.2)) ? Value(Value(0.55)) : Value(Value(0.17)))}, {K_HalfV, Value(0.32)}, {K_Radius, Value(0.06)}, {K_Depth, Value(0.02)}, {K_Trim, v_Rubber}}));
return Value();
})});
return Value();
})}), true}}));
Value v_Hulls = MakeArray({Call(v_Box, Value(), {Add(Div(Neg(v_L), Value(2.0)), Value(0.95)), v_Rear, Value(1.82), v_Deck, v_Hood, MakeObject({})}), Call(v_Box, Value(), {v_Rear, v_Front, Value(2.96), v_Deck, v_CabRoof, MakeObject({{K_Apertures, v_CabWindows}}), Value(0.5)}), Call(v_Box, Value(), {v_Front, Sub(Div(v_L, Value(2.0)), Value(0.95)), Value(1.82), v_Deck, v_ShortHigh, MakeObject({})})});
return MakeObject({{K_Label, S_83}, {K_Length, v_L}, {K_HalfWidth, Value(1.5)}, {K_SillY, Value(1.1)}, {K_RoofY, v_CabRoof}, {K_Hulls, v_Hulls}, {K_RunningGear, CallMethod(MakeArray({Sub(Div(v_L, Value(2.0)), Value(2.9)), Add(Div(Neg(v_L), Value(2.0)), Value(2.9))}), K_map, {MakeFn([=](const Value& Self_, Args A_) mutable -> Value {
Value v_X = A_[0];
return (MakeObject({{K_X, v_X}, {K_Name, S_81}}));
return Value();
})})}, {K_AnchorX, MakeArray({Sub(Div(v_L, Value(2.0)), Value(2.9)), Add(Div(Neg(v_L), Value(2.0)), Value(2.9))})}, {K_Couplings, MakeObject({{K_Front, Get(v_D, K_Coupling)}, {K_Rear, Get(v_D, K_Coupling)}})}, {K_Gangway, MakeObject({{K_Name, S_66}, {K_Width, Value(0.0)}, {K_FloorY, Value(0.0)}, {K_RoofY, Value(0.0)}})}, {K_WireContact, Value(false)}, {K_Lettering, MakeArray({MakeObject({{K_Category, S_67}, {K_X, v_CabX}, {K_Y, Value(2.66)}, {K_Height, Value(0.36)}, {K_Side, Value(0.0)}}), MakeObject({{K_Category, S_71}, {K_X, Value(0.0)}, {K_Y, Value(1.3)}, {K_Height, Value(0.07)}, {K_Side, Value(0.0)}})})}, {K_Fit, MakeFn([=](const Value& This, Args A_) mutable -> Value {
Value v_A = A_[0];
Set(v_A, K_Finish, Get(g_Finishes, K_PaintedSteel));
CallMethod(v_A, K_Box, {Value(0.0), Value(1.42), Value(0.0), Sub(v_L, Value(0.2)), Value(0.16), Value(2.9), Value(0.015)});
{
Value t310_ = Iter(MakeArray({Neg(Value(1.0)), Value(1.0)}));
for (size_t t311_ = 0u; t311_ < Length(t310_); ++t311_) {
Value v_Side = ElementAt(t310_, t311_);
{
Set(v_A, K_Finish, Get(g_Finishes, K_Paint));
CallMethod(v_A, K_Box, {Value(0.0), Value(1.28), Mul(v_Side, Value(1.46)), Sub(v_L, Value(1.7)), Value(0.3), Value(0.05), Value(0.012)});
Set(v_A, K_Finish, Get(g_Finishes, K_Underbody));
CallMethod(v_A, K_Box, {Neg(Value(0.1)), Value(0.74), Mul(v_Side, Value(0.86)), Value(4.4), Value(0.72), Value(0.86), Value(0.12)});
Value v_Z = Mul(v_Side, Value(0.918));
{
Value v_X = Add(Div(Neg(v_L), Value(2.0)), Value(1.5));
for (; Lt(v_X, Sub(v_Rear, Value(0.5))); (v_X = Add(P2{v_X, Value(0.74)}))) {
{
Set(v_A, K_Finish, Get(g_Finishes, K_Paint));
CallMethod(v_A, K_Box, {v_X, Sub(Div((Add(v_Deck, v_Hood)), Value(2.0)), Value(0.12)), v_Z, Value(0.66), Sub(Sub(v_Hood, v_Deck), Value(0.62)), Value(0.028), Value(0.008)});
Set(v_A, K_Finish, Get(g_Finishes, K_DarkSteel));
{
Value t312_ = Iter(MakeArray({Add(v_Deck, Value(0.5)), Sub(v_Hood, Value(0.8))}));
for (size_t t313_ = 0u; t313_ < Length(t312_); ++t313_) {
Value v_Y = ElementAt(t312_, t313_);
CallMethod(v_A, K_Box, {Add(v_X, Value(0.27)), v_Y, Add(v_Z, Mul(v_Side, Value(0.02))), Value(0.05), Value(0.1), Value(0.025), Value(0.006)});
}
}
}
}
}
F_LouvreBank(Value(), {v_A, Add(Div(Neg(v_L), Value(2.0)), Value(2.3)), Sub(v_Hood, Value(0.42)), Mul(v_Side, Value(0.942)), v_Side, Value(1.5), Value(0.52), Get(g_Finishes, K_DarkSteel)});
F_LouvreBank(Value(), {v_A, Sub(v_Rear, Value(1.5)), Sub(v_Hood, Value(0.42)), Mul(v_Side, Value(0.942)), v_Side, Value(1.5), Value(0.52), Get(g_Finishes, K_DarkSteel)});
{
Value t314_ = Iter(MakeArray({MakeArray({Add(Div(Neg(v_L), Value(2.0)), Value(0.5)), Sub(v_Rear, Value(0.15))}), MakeArray({Add(v_Front, Value(0.15)), Sub(Div(v_L, Value(2.0)), Value(0.5))})}));
for (size_t t315_ = 0u; t315_ < Length(t314_); ++t315_) {
Value t316_ = ElementAt(t314_, t315_);
Value v_X0 = GetIndex(t316_, Value(0.0));
Value v_X1 = GetIndex(t316_, Value(1.0));
{
Set(v_A, K_Finish, Get(g_Finishes, K_SafetyYellow));
CallMethod(v_A, K_Cylinder, {MakeArray({v_X0, Add(v_Deck, Value(1.05)), Mul(v_Side, Value(1.42))}), MakeArray({v_X1, Add(v_Deck, Value(1.05)), Mul(v_Side, Value(1.42))}), Value(0.017), Value(9.0)});
Value v_N = Math_max({Value(1.0), Math_round({Div((Sub(v_X1, v_X0)), Value(1.5))})});
{
Value v_K = Value(0.0);
for (; Le(v_K, v_N); PostAdd(v_K, 1.0)) {
CallMethod(v_A, K_Cylinder, {MakeArray({Add(v_X0, Div(Mul((Sub(v_X1, v_X0)), v_K), v_N)), v_Deck, Mul(v_Side, Value(1.42))}), MakeArray({Add(v_X0, Div(Mul((Sub(v_X1, v_X0)), v_K), v_N)), Add(v_Deck, Value(1.05)), Mul(v_Side, Value(1.42))}), Value(0.017), Value(9.0)});
}
}
}
}
}
{
Value t317_ = Iter(MakeArray({Neg(Value(1.0)), Value(1.0)}));
for (size_t t318_ = 0u; t318_ < Length(t317_); ++t318_) {
Value v_E = ElementAt(t317_, t318_);
{
{
Value v_K = Value(0.0);
for (; Lt(v_K, Value(4.0)); PostAdd(v_K, 1.0)) {
{
Set(v_A, K_Finish, Get(g_Finishes, K_DarkSteel));
CallMethod(v_A, K_Box, {Mul(v_E, (Sub(Div(v_L, Value(2.0)), Value(0.42)))), Add(Value(0.5), Mul(v_K, Value(0.29))), Mul(v_Side, Value(1.3)), Value(0.5), Value(0.035), Value(0.3), Value(0.006)});
}
}
}
F_VerticalGrab(Value(), {v_A, Mul(v_E, (Sub(Div(v_L, Value(2.0)), Value(0.12)))), Value(0.6), Value(2.5), Mul(v_Side, Value(1.42)), v_Side, Get(g_Finishes, K_SafetyYellow)});
}
}
}
}
}
}
F_RoofFans(Value(), {v_A, v_Hood, MakeArray({Add(Div(Neg(v_L), Value(2.0)), Value(1.9)), Add(Div(Neg(v_L), Value(2.0)), Value(3.05)), Add(Div(Neg(v_L), Value(2.0)), Value(4.2))}), Value(0.46)});
Set(v_A, K_Finish, Get(g_Finishes, K_DarkSteel));
CallMethod(v_A, K_Box, {Sub(v_Rear, Value(2.6)), Add(v_Hood, Value(0.12)), Value(0.0), Value(0.75), Value(0.28), Value(0.32), Value(0.04)});
CallMethod(v_A, K_Box, {Sub(v_Rear, Value(4.4)), Add(v_Hood, Value(0.12)), Value(0.0), Value(0.75), Value(0.28), Value(0.32), Value(0.04)});
Set(v_A, K_Finish, Get(g_Finishes, K_Brass));
{
Value v_K = Value(0.0);
for (; Lt(v_K, Value(5.0)); PostAdd(v_K, 1.0)) {
CallMethod(v_A, K_Lathe, {MakeArray({MakeArray({Value(0.018), Value(0.0)}), MakeArray({Value(0.024), Value(0.22)}), MakeArray({Value(0.06), Value(0.34)})}), Value(14.0), S_9, Sub(v_CabX, Value(0.1)), Add(v_CabRoof, Value(0.09)), Add(Neg(Value(0.2)), Mul(v_K, Value(0.1)))});
}
}
{
Value t319_ = Iter(MakeArray({Neg(Value(1.0)), Value(1.0)}));
for (size_t t320_ = 0u; t320_ < Length(t319_); ++t320_) {
Value v_E = ElementAt(t319_, t320_);
{
Set(v_A, K_Finish, Get(g_Finishes, K_PaintedSteel));
CallMethod(v_A, K_Within, {F_PlaceAt(Value(), {Value(0.0), Value(0.0), Value(0.0)}), MakeFn([=](const Value& Self_, Args A_) mutable -> Value {
return CallMethod(v_A, K_Prism, {F_FilletOutline(Value(), {MakeArray({MakeArray({Mul(v_E, (Sub(Div(v_L, Value(2.0)), Value(0.02)))), Value(0.68), Value(0.03)}), MakeArray({Mul(v_E, (Add(Div(v_L, Value(2.0)), Value(0.14)))), Value(0.18), Value(0.03)}), MakeArray({Mul(v_E, (Sub(Div(v_L, Value(2.0)), Value(0.04)))), Value(0.18), Value(0.02)}), MakeArray({Mul(v_E, (Sub(Div(v_L, Value(2.0)), Value(0.16)))), Value(0.68), Value(0.02)})}), Value(3.0)}), MakeArray(Args()), Neg(Value(1.4)), Value(1.4), Value(0.015)});
return Value();
})});
{
Value t321_ = Iter(MakeArray({Neg(Value(1.05)), Value(1.05)}));
for (size_t t322_ = 0u; t322_ < Length(t321_); ++t322_) {
Value v_Z = ElementAt(t321_, t322_);
CallMethod(v_A, K_Box, {Mul(v_E, (Sub(Div(v_L, Value(2.0)), Value(0.14)))), Value(1.0), v_Z, Value(0.1), Value(0.7), Value(0.62), Value(0.015)});
}
}
Value v_HoodTop = (Gt(v_E, Value(0.0)) ? Value(v_ShortHigh) : Value(v_Hood));
{
Value t323_ = Iter(MakeArray({Neg(Value(0.13)), Value(0.13)}));
for (size_t t324_ = 0u; t324_ < Length(t323_); ++t324_) {
Value v_Z = ElementAt(t323_, t324_);
F_Lamp(Value(), {v_A, MakeArray({Mul(v_E, (Sub(Div(v_L, Value(2.0)), Value(0.92)))), Sub(v_HoodTop, Value(0.28)), v_Z}), v_E, Value(0.1), Get(g_Finishes, K_LampWhite), Get(g_Finishes, K_Chrome), Value(0.12)});
}
}
F_Handrail(Value(), {v_A, MakeArray({MakeArray({Mul(v_E, (Sub(Div(v_L, Value(2.0)), Value(0.12)))), v_Deck, Neg(Value(1.3))}), MakeArray({Mul(v_E, (Sub(Div(v_L, Value(2.0)), Value(0.12)))), Add(v_Deck, Value(1.05)), Neg(Value(1.3))}), MakeArray({Mul(v_E, (Sub(Div(v_L, Value(2.0)), Value(0.12)))), Add(v_Deck, Value(1.05)), Value(1.3)}), MakeArray({Mul(v_E, (Sub(Div(v_L, Value(2.0)), Value(0.12)))), v_Deck, Value(1.3)})}), Value(0.017), Get(g_Finishes, K_SafetyYellow)});
}
}
}
Set(v_A, K_Finish, ([&]() -> Value { Value o_ = NewObject(); Assign(o_, Get(g_Finishes, K_InteriorFloor)); Set(o_, K_Occlusion, Value(0.4)); return o_; }()));
CallMethod(v_A, K_Box, {v_CabX, Add(v_Deck, Value(0.42)), Value(0.0), Sub(v_CabLength, Value(0.2)), Value(0.05), Value(2.7)});
{
Value t325_ = Iter(MakeArray({Neg(Value(1.0)), Value(1.0)}));
for (size_t t326_ = 0u; t326_ < Length(t325_); ++t326_) {
Value v_Side = ElementAt(t325_, t326_);
{
Set(v_A, K_Finish, ([&]() -> Value { Value o_ = NewObject(); Assign(o_, Get(g_Finishes, K_InteriorTimber)); Set(o_, K_Occlusion, Value(0.4)); return o_; }()));
CallMethod(v_A, K_Box, {v_CabX, Add(v_Deck, Value(0.98)), Mul(v_Side, Value(0.85)), Value(0.5), Value(0.12), Value(0.5), Value(0.04)});
CallMethod(v_A, K_Box, {Sub(v_CabX, Value(0.26)), Add(v_Deck, Value(1.35)), Mul(v_Side, Value(0.85)), Value(0.12), Value(0.7), Value(0.5), Value(0.04)});
}
}
}
Set(v_A, K_Finish, ([&]() -> Value { Value o_ = NewObject(); Assign(o_, Get(g_Finishes, K_BlackEnamel)); Set(o_, K_Occlusion, Value(0.4)); return o_; }()));
CallMethod(v_A, K_Box, {Add(v_CabX, Value(0.6)), Add(v_Deck, Value(1.0)), Value(0.8), Value(0.5), Value(1.1), Value(0.7), Value(0.05)});
return Value();
})}});
return Value();
}

static Value F_ElectricLocomotive(const Value& This, Args A_)
{
Value v_D = A_[0];
Value v_S = A_[1];
Value v_Modern = Value(SEq(Get(Get(v_D, K_Genes), K_Era), S_30));
Value v_G = ([&]() -> Value { Value o_ = NewObject(); Assign(o_, Get(v_D, K_Genes)); Set(o_, K_SillY, Value(1.24)); Set(o_, K_RoofY, CallMethod(v_S, K_Range, {Value(3.85), Value(4.02)})); Set(o_, K_CantrailY, Value(3.18)); Set(o_, K_FloorY, Value(1.36)); Set(o_, K_WindowRadius, (Truthy(v_Modern) ? Value(Value(0.1)) : Value(Value(0.24)))); Set(o_, K_WindowWidth, (Truthy(v_Modern) ? Value(Value(0.9)) : Value(Value(0.5)))); Set(o_, K_WindowPitch, Value(2.4)); Set(o_, K_WindowLow, Value(2.35)); Set(o_, K_WindowHigh, Value(2.85)); Set(o_, K_WindowArch, Value(0.0)); Set(o_, K_WindowSkew, Value(0.0)); Set(o_, K_UpperWindows, Value()); Set(o_, K_Clerestory, Value()); Set(o_, K_Reliefs, MakeFn([=](const Value& Self_, Args A_) mutable -> Value {
return MakeArray(Args());
return Value();
})); return o_; }());
Value v_L = CallMethod(v_S, K_Range, {Value(16.2), Value(19.2)});
Value v_Nose = (Truthy(v_Modern) ? Value(MakeObject({{K_Style, S_84}, {K_Reach, CallMethod(v_S, K_Range, {Value(0.7), Value(1.15)})}, {K_Rake, CallMethod(v_S, K_Range, {Value(0.35), Value(0.8)})}, {K_Chin, Value(0.12)}})) : Value(MakeObject({{K_Style, CallMethod(v_S, K_Choose, {MakeArray({S_85, S_60, S_43})})}, {K_Reach, CallMethod(v_S, K_Range, {Value(0.45), Value(0.9)})}, {K_Rake, CallMethod(v_S, K_Range, {Value(0.0), Value(0.25)})}})));
Value v_Freight2 = Get(v_D, K_Coupling);
return F_PassengerBody(Value(), {v_G, MakeObject({{K_Label, (Truthy(v_Modern) ? Value(S_86) : Value(S_87))}, {K_Length, v_L}, {K_Front, v_Nose}, {K_Rear, v_Nose}, {K_Doors, MakeArray({MakeObject({{K_X, Sub(Div(v_L, Value(2.0)), Value(2.35))}, {K_Width, Value(0.62)}}), MakeObject({{K_X, Add(Div(Neg(v_L), Value(2.0)), Value(2.35))}, {K_Width, Value(0.62)}})})}, {K_Bogie, S_88}, {K_BogieX, MakeArray({Sub(Div(v_L, Value(2.0)), Value(3.9)), Add(Div(Neg(v_L), Value(2.0)), Value(3.9))})}, {K_Couplings, MakeObject({{K_Front, v_Freight2}, {K_Rear, v_Freight2}})}, {K_Gangway, S_66}, {K_CabFront, Value(true)}, {K_CabRear, Value(true)}, {K_Layout, S_35}, {K_Windshield, MakeObject({{K_Low, Value(2.3)}, {K_High, Value(3.06)}, {K_Split, (Truthy(v_Modern) ? Value(Value(1.0)) : Value(CallMethod(v_S, K_Choose, {MakeArray({Value(2.0), Value(3.0)})})))}, {K_Margin, Value(0.22)}, {K_Taper, (Truthy(v_Modern) ? Value(Value(0.12)) : Value(Value(0.0)))}})}, {K_Skirted, Value(false)}, {K_WireContact, Value(true)}, {K_Lettering, MakeArray({MakeObject({{K_Category, S_70}, {K_X, Value(0.0)}, {K_Y, Value(1.72)}, {K_Height, Value(0.36)}, {K_Side, Value(0.0)}}), MakeObject({{K_Category, S_89}, {K_X, Mul(v_L, Value(0.33))}, {K_Y, Value(1.5)}, {K_Height, Value(0.22)}, {K_Side, Value(0.0)}}), MakeObject({{K_Category, S_71}, {K_X, Value(0.0)}, {K_Y, Value(1.36)}, {K_Height, Value(0.075)}, {K_Side, Value(0.0)}})})}, {K_Extra, MakeFn([=](const Value& This, Args A_) mutable -> Value {
Value v_A = A_[0];
Value v_Style = (Truthy(v_Modern) ? Value(S_31) : Value(S_90));
F_ConstructPantograph(Value(), {v_A, Mul(v_L, Value(0.27)), Get(v_G, K_RoofY), Get(v_G, K_WireY), v_Style, Value(false), (Truthy(v_Modern) ? Value(Get(g_Finishes, K_TruckPaint)) : Value(Get(g_Finishes, K_SignalRed)))});
CallMethod(v_A, K_Within, {F_PlaceAt(Value(), {Value(0.0), Value(0.0), Value(0.0), Value(3.141592653589793)}), MakeFn([=](const Value& Self_, Args A_) mutable -> Value {
return F_ConstructPantograph(Value(), {v_A, Mul(v_L, Value(0.27)), Get(v_G, K_RoofY), Get(v_G, K_WireY), v_Style, Value(true), (Truthy(v_Modern) ? Value(Get(g_Finishes, K_TruckPaint)) : Value(Get(g_Finishes, K_SignalRed)))});
return Value();
})});
F_RoofUnit(Value(), {v_A, Value(0.0), Sub(Get(v_G, K_RoofY), Value(0.03)), Value(3.2), Value(1.5), Value(0.24), Get(g_Finishes, K_RoofEquipment), Value(3.0)});
{
Value t327_ = Iter(MakeArray({Neg(Value(1.0)), Value(1.0)}));
for (size_t t328_ = 0u; t328_ < Length(t327_); ++t328_) {
Value v_Side = ElementAt(t327_, t328_);
{
{
Value t329_ = Iter((Truthy(v_Modern) ? Value(MakeArray({Neg(Value(1.6)), Value(0.0), Value(1.6)})) : Value(MakeArray({Neg(Value(2.3)), Value(2.3)}))));
for (size_t t330_ = 0u; t330_ < Length(t329_); ++t330_) {
Value v_X = ElementAt(t329_, t330_);
F_LouvreBank(Value(), {v_A, v_X, Value(2.72), Mul(v_Side, (Add(Div(Get(v_G, K_Width), Value(2.0)), Value(0.006)))), v_Side, Value(1.35), Value(0.62), (Truthy(v_Modern) ? Value(Get(g_Finishes, K_DarkSteel)) : Value(Get(g_Finishes, K_Aluminium)))});
}
}
Set(v_A, K_Finish, Get(g_Finishes, K_Underbody));
CallMethod(v_A, K_Box, {Value(0.0), Div((Add(Value(0.29), Get(v_G, K_SillY))), Value(2.0)), Mul(v_Side, Value(0.8)), Value(3.4), Sub(Get(v_G, K_SillY), Value(0.29)), Value(0.9), Value(0.06)});
}
}
}
Set(v_A, K_Finish, Get(g_Finishes, K_PaintedSteel));
{
Value t331_ = Iter(MakeArray({Neg(Value(1.0)), Value(1.0)}));
for (size_t t332_ = 0u; t332_ < Length(t331_); ++t332_) {
Value v_E = ElementAt(t331_, t332_);
{
Value v_Root = Sub(Sub(Div(v_L, Value(2.0)), Get(v_Nose, K_Reach)), Value(0.3));
Value v_Face = Sub(Div(v_L, Value(2.0)), Value(0.06));
CallMethod(v_A, K_Box, {Div(Mul(v_E, (Add(v_Root, v_Face))), Value(2.0)), Div((Add(Add(Value(0.78), Get(v_G, K_SillY)), Value(0.02))), Value(2.0)), Value(0.0), Sub(v_Face, v_Root), Sub(Add(Get(v_G, K_SillY), Value(0.02)), Value(0.78)), Sub(Get(v_G, K_Width), Value(0.3)), Value(0.03)});
}
}
}
return Value();
})}})});
return Value();
}

static Value F_ColourFromHsl(const Value& This, Args A_)
{
Value v_H = A_[0];
Value v_S = A_[1];
Value v_L = A_[2];
Value v_Channel = MakeFn([=](const Value& Self_, Args A_) mutable -> Value {
Value v_N = A_[0];
Value v_K = Mod((Add(v_N, Mul(v_H, Value(12.0)))), Value(12.0));
return Sub(P2{v_L, Mul(P2{Mul(P2{v_S, Math_min({v_L, Sub(Value(1.0), v_L)})}), Math_max({Neg(Value(1.0)), Math_min({Sub(v_K, Value(3.0)), Sub(Value(9.0), v_K), Value(1.0)})})})});
return Value();
});
return MakeArray({Call(v_Channel, Value(), {Value(0.0)}), Call(v_Channel, Value(), {Value(8.0)}), Call(v_Channel, Value(), {Value(4.0)})});
return Value();
}

static Value F_ConstructBaseLivery(const Value& This, Args A_)
{
Value v_Seed = A_[0];
Value v_Era = A_[1];
Value v_Tram = A_[2];
Value v_Bare = A_[3];
Value v_S = A_[4];
Value v_Hue = Call(g_SeedPhase, Value(), {v_Seed, Value(0.7548776662), Value(0.31)});
Value v_Other = Call(g_Fraction, Value(), {Add(P2{v_Hue, CallMethod(v_S, K_Choose, {MakeArray({Value(0.5), Value(0.42), Value(0.58), Value(0.08), Value(0.33)})})})});
Value v_Cream = CallMethod(v_S, K_Choose, {MakeArray({MakeArray({Value(0.9), Value(0.85), Value(0.7)}), MakeArray({Value(0.93), Value(0.91), Value(0.84)}), MakeArray({Value(0.86), Value(0.8), Value(0.62)})})});
Value v_Operator = Concat({S_46, CallMethod(v_S, K_Choose, {g_Places}), S_51, CallMethod(v_S, K_Choose, {GetIndex(g_Endings, (Truthy(v_Tram) ? Value(S_85) : Value(v_Era)))}), S_46});
Value v_Initials = CallMethod(MethodCall{CallMethod(MethodCall{CallMethod(MethodCall{CallMethod(v_Operator, K_split, {S_51}), K_filter, {MakeFn([=](const Value& Self_, Args A_) mutable -> Value {
Value v_Word = A_[0];
return Value(RegexTest("/[A-Z&]/", GetIndex(v_Word, Value(0.0))));
return Value();
})}}), K_map, {MakeFn([=](const Value& Self_, Args A_) mutable -> Value {
Value v_Word = A_[0];
return GetIndex(v_Word, Value(0.0));
return Value();
})}}), K_join, {S_46}});
Value v_Shared = MakeObject({{K_StripeWidth, CallMethod(v_S, K_Range, {Value(0.035), Value(0.11)})}, {K_Slant, CallMethod(v_S, K_Range, {Neg(Value(0.9)), Value(0.9)})}, {K_Operator, v_Operator}, {K_Initials, v_Initials}, {K_SymbolIndex, Math_floor({Mul(P2{Call(g_SeedPhase, Value(), {v_Seed, Value(0.569840291), Value(0.7)}), Value(8.0)})})}, {K_ClassName, Concat({S_46, CallMethod(v_S, K_Choose, {MakeArray({S_89, S_139, S_140})}), S_51, Add(P2{Value(100.0), Mod(P2{F_ScrambleSeed(Value(), {v_Seed}), Value(900.0)})}), S_46})}});
if (SEq(v_Era, S_32)) {
{
Value v_Body = F_ColourFromHsl(Value(), {v_Hue, CallMethod(v_S, K_Range, {Value(0.42), Value(0.72)}), CallMethod(v_S, K_Range, {Value(0.13), Value(0.24)})});
return ([&]() -> Value { Value o_ = NewObject(); Assign(o_, v_Shared); Set(o_, K_Pattern, CallMethod(v_S, K_Choose, {MakeArray({Value(0.0), Value(0.0), Value(1.0), Value(6.0)})})); Set(o_, K_Body, v_Body); Set(o_, K_Second, (Truthy(CallMethod(v_S, K_Chance, {Value(0.5)})) ? Value(v_Cream) : Value(F_ColourFromHsl(Value(), {v_Other, Value(0.4), Value(0.3)})))); Set(o_, K_Stripe, CallMethod(v_S, K_Choose, {MakeArray({MakeArray({Value(0.83), Value(0.65), Value(0.28)}), v_Cream, MakeArray({Value(0.74), Value(0.16), Value(0.1)})})})); Set(o_, K_Roof, CallMethod(v_S, K_Choose, {MakeArray({MakeArray({Value(0.2), Value(0.2), Value(0.21)}), MakeArray({Value(0.36), Value(0.35), Value(0.33)}), MakeArray({Value(0.27), Value(0.17), Value(0.13)})})})); Set(o_, K_BandLow, Value(1.86)); Set(o_, K_BandHigh, Value(2.95)); Set(o_, K_StripeY, CallMethod(v_S, K_Range, {Value(1.45), Value(1.75)})); Set(o_, K_Bare, Value(0.0)); Set(o_, K_Gloss, Value(0.3)); Set(o_, K_Lettering, S_141); Set(o_, K_LetterColour, CallMethod(v_S, K_Choose, {MakeArray({S_142, S_143})})); return o_; }());
}
}
if (SEq(v_Era, S_33)) {
{
Value v_Body = F_ColourFromHsl(Value(), {v_Hue, CallMethod(v_S, K_Range, {Value(0.5), Value(0.82)}), CallMethod(v_S, K_Range, {Value(0.2), Value(0.36)})});
return ([&]() -> Value { Value o_ = NewObject(); Assign(o_, v_Shared); Set(o_, K_Pattern, (Truthy(v_Bare) ? Value(Value(5.0)) : Value(CallMethod(v_S, K_Choose, {MakeArray({Value(1.0), Value(1.0), Value(7.0), Value(2.0), Value(6.0)})})))); Set(o_, K_Body, v_Body); Set(o_, K_Second, (Truthy(CallMethod(v_S, K_Chance, {Value(0.75)})) ? Value(v_Cream) : Value(F_ColourFromHsl(Value(), {v_Other, Value(0.55), Value(0.4)})))); Set(o_, K_Stripe, CallMethod(v_S, K_Choose, {MakeArray({v_Cream, MakeArray({Value(0.85), Value(0.64), Value(0.2)}), MakeArray({Value(0.8), Value(0.14), Value(0.1)}), F_ColourFromHsl(Value(), {v_Other, Value(0.7), Value(0.45)})})})); Set(o_, K_Roof, CallMethod(v_S, K_Choose, {MakeArray({MakeArray({Value(0.46), Value(0.46), Value(0.46)}), MakeArray({Value(0.7), Value(0.7), Value(0.69)}), MakeArray({Value(0.24), Value(0.25), Value(0.26)})})})); Set(o_, K_BandLow, Value(1.86)); Set(o_, K_BandHigh, Value(2.92)); Set(o_, K_StripeY, CallMethod(v_S, K_Range, {Value(1.5), Value(1.86)})); Set(o_, K_Bare, (Truthy(v_Bare) ? Value(Value(1.0)) : Value(Value(0.0)))); Set(o_, K_Gloss, Value(0.26)); Set(o_, K_Lettering, CallMethod(v_S, K_Choose, {MakeArray({S_141, S_144})})); Set(o_, K_LetterColour, (Truthy(v_Bare) ? Value(S_145) : Value(CallMethod(v_S, K_Choose, {MakeArray({S_146, S_147, S_148})})))); return o_; }());
}
}
Value v_Ground = CallMethod(v_S, K_Choose, {MakeArray({MakeArray({Value(0.92), Value(0.92), Value(0.91)}), MakeArray({Value(0.72), Value(0.74), Value(0.76)}), MakeArray({Value(0.94), Value(0.93), Value(0.88)}), MakeArray({Value(0.16), Value(0.17), Value(0.19)}), F_ColourFromHsl(Value(), {v_Hue, CallMethod(v_S, K_Range, {Value(0.62), Value(0.9)}), CallMethod(v_S, K_Range, {Value(0.3), Value(0.46)})})})});
Value v_Accent = F_ColourFromHsl(Value(), {v_Hue, CallMethod(v_S, K_Range, {Value(0.7), Value(0.95)}), CallMethod(v_S, K_Range, {Value(0.34), Value(0.5)})});
Value v_Bright = Value(Gt(Add(Add(GetIndex(v_Ground, Value(0.0)), GetIndex(v_Ground, Value(1.0))), GetIndex(v_Ground, Value(2.0))), Value(1.7)));
return ([&]() -> Value { Value o_ = NewObject(); Assign(o_, v_Shared); Set(o_, K_Pattern, CallMethod(v_S, K_Choose, {MakeArray({Value(2.0), Value(3.0), Value(4.0), Value(8.0), Value(3.0), Value(4.0)})})); Set(o_, K_Body, v_Ground); Set(o_, K_Second, v_Accent); Set(o_, K_Stripe, (Truthy(CallMethod(v_S, K_Chance, {Value(0.5)})) ? Value(F_ColourFromHsl(Value(), {v_Other, Value(0.8), Value(0.5)})) : Value((Truthy(v_Bright) ? Value(MakeArray({Value(0.2), Value(0.21), Value(0.23)})) : Value(MakeArray({Value(0.93), Value(0.93), Value(0.92)})))))); Set(o_, K_Roof, CallMethod(v_S, K_Choose, {MakeArray({MakeArray({Value(0.44), Value(0.45), Value(0.47)}), MakeArray({Value(0.24), Value(0.25), Value(0.27)}), MakeArray({Value(0.62), Value(0.63), Value(0.64)})})})); Set(o_, K_BandLow, Value(1.7)); Set(o_, K_BandHigh, Value(2.8)); Set(o_, K_StripeY, CallMethod(v_S, K_Range, {Value(0.85), Value(1.35)})); Set(o_, K_Bare, (Truthy(CallMethod(v_S, K_Chance, {Value(0.18)})) ? Value(Value(1.0)) : Value(Value(0.0)))); Set(o_, K_Gloss, Value(0.2)); Set(o_, K_Lettering, CallMethod(v_S, K_Choose, {MakeArray({S_149, S_144})})); Set(o_, K_LetterColour, (Truthy(v_Bright) ? Value(S_150) : Value(S_151))); return o_; }());
return Value();
}

static Value F_ConstructLivery(const Value& This, Args A_)
{
Value v_Seed = A_[0];
Value v_Era = A_[1];
Value v_Tram = A_[2];
Value v_Bare = A_[3];
Value v_S = A_[4];
Value v_Base = F_ConstructBaseLivery(Value(), {v_Seed, v_Era, v_Tram, v_Bare, v_S});
if (Ge(P2{Call(g_SeedPhase, Value(), {v_Seed, Value(0.4142135623), Value(0.27)}), Value(0.62)})) {
return v_Base;
}
Value v_Scheme = GetIndex(P2{g_VividSchemes, Math_floor({Mul(P2{Call(g_SeedPhase, Value(), {v_Seed, Value(0.3247179572), Value(0.61)}), Get(g_VividSchemes, K_length)})})});
Value v_Dark = Value(Lt(Add(Add(GetIndex(Get(v_Scheme, K_Body), Value(0.0)), GetIndex(Get(v_Scheme, K_Body), Value(1.0))), GetIndex(Get(v_Scheme, K_Body), Value(2.0))), Value(1.25)));
return ([&]() -> Value { Value o_ = NewObject(); Assign(o_, v_Base); Set(o_, K_Body, Get(v_Scheme, K_Body)); Set(o_, K_Second, Get(v_Scheme, K_Second)); Set(o_, K_Stripe, Get(v_Scheme, K_Stripe)); Set(o_, K_LetterColour, (Truthy(Get(v_Base, K_Bare)) ? Value(Get(v_Base, K_LetterColour)) : Value((Truthy(v_Dark) ? Value(S_152) : Value(S_150))))); return o_; }());
return Value();
}

static Value F_ConstructSection(const Value& This, Args A_)
{
Value v_S = A_[0];
Value v_Z = MakeArray(Args());
Value v_Y = MakeArray(Args());
Value v_Add = MakeFn([=](const Value& Self_, Args A_) mutable -> Value {
Value v_Pz = A_[0];
Value v_Py = A_[1];
if ((Truthy(Get(v_Z, K_length)) && Lt(P2{Math_hypot({Sub(v_Pz, GetIndex(v_Z, Sub(Get(v_Z, K_length), Value(1.0)))), Sub(v_Py, GetIndex(v_Y, Sub(Get(v_Y, K_length), Value(1.0))))}), Value(0.00001)}))) {
return Value();
}
CallMethod(v_Z, K_push, {v_Pz});
CallMethod(v_Y, K_push, {v_Py});
return Value();
});
Value v_SideStart = Value(0.0);
Value v_RoofStart = Value(0.0);
if (SEq(Get(v_S, K_Category), S_58)) {
{
Value v_Mid = Div((Add(Get(v_S, K_FloorY), Get(v_S, K_RoofY))), Value(2.0));
Value v_High = Div((Sub(Get(v_S, K_RoofY), Get(v_S, K_FloorY))), Value(2.0));
{
Value v_I = Value(0.0);
for (; Le(v_I, Value(30.0)); PostAdd(v_I, 1.0)) {
{
Value v_T = Mul(Div(v_I, Value(30.0)), Value(3.141592653589793));
Call(v_Add, Value(), {Mul(P2{Div(Get(v_S, K_Width), Value(2.0)), Math_sin({v_T})}), Sub(P2{v_Mid, Mul(P2{v_High, Math_cos({v_T})})})});
}
}
}
(v_RoofStart = Value(20.0));
}
} else {
{
Value v_Half = Div(Get(v_S, K_Width), Value(2.0));
Value v_SillZ = Sub(v_Half, Get(v_S, K_SillInset));
Call(v_Add, Value(), {Value(0.0), Get(v_S, K_FloorY)});
{
Value v_I = Value(0.0);
for (; Le(v_I, Value(6.0)); PostAdd(v_I, 1.0)) {
{
Value v_T = Mul(Mul(Div(v_I, Value(6.0)), Value(3.141592653589793)), Value(0.5));
Call(v_Add, Value(), {Add(P2{Sub(v_SillZ, Get(v_S, K_SillRadius)), Mul(P2{Math_sin({v_T}), Get(v_S, K_SillRadius)})}), Sub(P2{Add(Get(v_S, K_FloorY), Get(v_S, K_SillRadius)), Mul(P2{Math_cos({v_T}), Get(v_S, K_SillRadius)})})});
}
}
}
(v_SideStart = Value(1.0));
Value v_Y0 = Add(Get(v_S, K_FloorY), Get(v_S, K_SillRadius));
{
Value v_I = Value(1.0);
for (; Le(v_I, Value(12.0)); PostAdd(v_I, 1.0)) {
{
Value v_T = Div(v_I, Value(12.0));
Call(v_Add, Value(), {Sub(Sub(v_Half, Mul(Get(v_S, K_SillInset), Pow((Sub(Value(1.0), v_T)), Value(2.4)))), Mul(Get(v_S, K_CantInset), Pow(v_T, Value(2.6)))), Add(v_Y0, Mul((Sub(Get(v_S, K_CantrailY), v_Y0)), v_T))});
}
}
}
(v_RoofStart = Sub(Get(v_Z, K_length), Value(1.0)));
Value v_RoofZ = Sub(v_Half, Get(v_S, K_CantInset));
Value v_Lower = Sub(Get(v_S, K_RoofY), (([&]() -> Value { Value l_ = GetQ(Get(v_S, K_Clerestory), K_Height); if (!IsNullish(l_)) return l_; return Value(0.0); }())));
Value v_Deck = (Truthy(Get(v_S, K_Clerestory)) ? Value(Div(Get(Get(v_S, K_Clerestory), K_Width), Value(2.0))) : Value(Value(0.0)));
Value v_Arch = MakeFn([=](const Value& Self_, Args A_) mutable -> Value {
Value v_T = A_[0];
Value v_HalfZ = A_[1];
Value v_From = A_[2];
Value v_To = A_[3];
Value v_N = A_[4];
return MakeArray({Mul(P2{v_HalfZ, Pow(P2{Math_cos({v_T}), (Div(Value(2.0), v_N))})}), Add(P2{v_From, Mul(P2{(Sub(v_To, v_From)), Pow(P2{Math_sin({v_T}), (Div(Value(2.0), v_N))})})})});
return Value();
});
{
Value v_I = Value(1.0);
for (; Le(v_I, Value(26.0)); PostAdd(v_I, 1.0)) {
{
Value t333_ = Call(v_Arch, Value(), {Mul(Mul(Div(v_I, Value(26.0)), Value(3.141592653589793)), Value(0.5)), v_RoofZ, Get(v_S, K_CantrailY), v_Lower, Get(v_S, K_RoofExponent)});
Value v_Pz = GetIndex(t333_, Value(0.0));
Value v_Py = GetIndex(t333_, Value(1.0));
if (Le(v_Pz, Add(v_Deck, Value(0.03)))) {
break;
}
Call(v_Add, Value(), {v_Pz, v_Py});
}
}
}
if (Truthy(Get(v_S, K_Clerestory))) {
{
Value v_DeckY = Add(GetIndex(v_Y, Sub(Get(v_Y, K_length), Value(1.0))), Value(0.012));
Value v_UpperY = Sub(Get(v_S, K_RoofY), Value(0.11));
Call(v_Add, Value(), {Add(v_Deck, Value(0.02)), v_DeckY});
Call(v_Add, Value(), {v_Deck, Add(v_DeckY, Value(0.02))});
Call(v_Add, Value(), {v_Deck, Sub(v_UpperY, Value(0.05))});
Call(v_Add, Value(), {Add(v_Deck, Value(0.05)), Sub(v_UpperY, Value(0.028))});
Call(v_Add, Value(), {Add(v_Deck, Value(0.055)), Sub(v_UpperY, Value(0.008))});
{
Value v_I = Value(1.0);
for (; Le(v_I, Value(12.0)); PostAdd(v_I, 1.0)) {
{
Value t334_ = Call(v_Arch, Value(), {Mul(Mul(Div(v_I, Value(12.0)), Value(3.141592653589793)), Value(0.5)), Add(v_Deck, Value(0.05)), v_UpperY, Get(v_S, K_RoofY), Value(2.0)});
Value v_Pz = GetIndex(t334_, Value(0.0));
Value v_Py = GetIndex(t334_, Value(1.0));
Call(v_Add, Value(), {Math_max({Value(0.0), v_Pz}), v_Py});
}
}
}
}
} else {
Call(v_Add, Value(), {Value(0.0), Get(v_S, K_RoofY)});
}
}
}
Value v_Arc = MakeArray({Value(0.0)});
{
Value v_I = Value(1.0);
for (; Lt(v_I, Get(v_Z, K_length)); PostAdd(v_I, 1.0)) {
CallMethod(v_Arc, K_push, {Add(P2{GetIndex(v_Arc, Sub(v_I, Value(1.0))), Math_hypot({Sub(GetIndex(v_Z, v_I), GetIndex(v_Z, Sub(v_I, Value(1.0)))), Sub(GetIndex(v_Y, v_I), GetIndex(v_Y, Sub(v_I, Value(1.0))))})})});
}
}
return MakeObject({{K_Z, v_Z}, {K_Y, v_Y}, {K_Arc, v_Arc}, {K_SideEnd, GetIndex(v_Arc, v_RoofStart)}, {K_FloorEnd, (SEq(Get(v_S, K_Category), S_58) ? Value(Value(0.0)) : Value(GetIndex(v_Arc, v_SideStart)))}});
return Value();
}

static Value F_ArcAtHeight(const Value& This, Args A_)
{
Value v_P = A_[0];
Value v_Height = A_[1];
{
Value v_I = Value(1.0);
for (; Lt(v_I, Get(Get(v_P, K_Y), K_length)); PostAdd(v_I, 1.0)) {
{
if ((Ge(GetIndex(Get(v_P, K_Y), v_I), v_Height) && Gt(GetIndex(Get(v_P, K_Y), v_I), GetIndex(Get(v_P, K_Y), Sub(v_I, Value(1.0)))))) {
{
Value v_T = Math_max({Value(0.0), Math_min({Value(1.0), Div((Sub(v_Height, GetIndex(Get(v_P, K_Y), Sub(v_I, Value(1.0))))), (Sub(GetIndex(Get(v_P, K_Y), v_I), GetIndex(Get(v_P, K_Y), Sub(v_I, Value(1.0))))))})});
return Add(GetIndex(Get(v_P, K_Arc), Sub(v_I, Value(1.0))), Mul((Sub(GetIndex(Get(v_P, K_Arc), v_I), GetIndex(Get(v_P, K_Arc), Sub(v_I, Value(1.0))))), v_T));
}
}
}
}
}
return GetIndex(Get(v_P, K_Arc), Sub(Get(Get(v_P, K_Arc), K_length), Value(1.0)));
return Value();
}

static Value F_ArcAtRoofWidth(const Value& This, Args A_)
{
Value v_P = A_[0];
Value v_Reach = A_[1];
{
Value v_I = Sub(Get(Get(v_P, K_Z), K_length), Value(1.0));
for (; Gt(v_I, Value(0.0)); PostAdd(v_I, -1.0)) {
{
if ((Ge(GetIndex(Get(v_P, K_Z), Sub(v_I, Value(1.0))), v_Reach) && Ge(GetIndex(Get(v_P, K_Arc), v_I), Mul(Get(v_P, K_SideEnd), Value(0.98))))) {
{
Value v_Drop = Sub(GetIndex(Get(v_P, K_Z), Sub(v_I, Value(1.0))), GetIndex(Get(v_P, K_Z), v_I));
Value v_T = (Gt(v_Drop, Value(1e-9)) ? Value(Div((Sub(GetIndex(Get(v_P, K_Z), Sub(v_I, Value(1.0))), v_Reach)), v_Drop)) : Value(Value(0.0)));
return Add(P2{GetIndex(Get(v_P, K_Arc), Sub(v_I, Value(1.0))), Mul(P2{(Sub(GetIndex(Get(v_P, K_Arc), v_I), GetIndex(Get(v_P, K_Arc), Sub(v_I, Value(1.0))))), Math_max({Value(0.0), Math_min({Value(1.0), v_T})})})});
}
}
}
}
}
return Get(v_P, K_SideEnd);
return Value();
}

static Value F_SampleSection(const Value& This, Args A_)
{
Value v_P = A_[0];
Value v_Arc = A_[1];
Value v_Low = Value(0.0);
Value v_High = Sub(Get(Get(v_P, K_Arc), K_length), Value(1.0));
while (Gt(Sub(v_High, v_Low), Value(1.0))) {
{
Value v_Mid = Shr(Add(v_Low, v_High), Value(1.0));
if (Le(GetIndex(Get(v_P, K_Arc), v_Mid), v_Arc)) {
(v_Low = v_Mid);
} else {
(v_High = v_Mid);
}
}
}
Value v_Length = Sub(GetIndex(Get(v_P, K_Arc), v_High), GetIndex(Get(v_P, K_Arc), v_Low));
Value v_T = (Gt(v_Length, Value(1e-9)) ? Value(Math_max({Value(0.0), Math_min({Value(1.0), Div((Sub(v_Arc, GetIndex(Get(v_P, K_Arc), v_Low))), v_Length)})})) : Value(Value(0.0)));
return MakeArray({Add(GetIndex(Get(v_P, K_Z), v_Low), Mul((Sub(GetIndex(Get(v_P, K_Z), v_High), GetIndex(Get(v_P, K_Z), v_Low))), v_T)), Add(GetIndex(Get(v_P, K_Y), v_Low), Mul((Sub(GetIndex(Get(v_P, K_Y), v_High), GetIndex(Get(v_P, K_Y), v_Low))), v_T))});
return Value();
}

static Value F_HalfWidthAt(const Value& This, Args A_)
{
Value v_P = A_[0];
Value v_Height = A_[1];
return GetIndex(P2{F_SampleSection(Value(), {v_P, F_ArcAtHeight(Value(), {v_P, v_Height})}), Value(0.0)});
return Value();
}

static Value F_MonotoneRead(const Value& This, Args A_)
{
Value v_Rows = A_[0];
Value v_Column = A_[1];
Value v_T = A_[2];
Value v_Count = Sub(Get(v_Rows, K_length), Value(1.0));
Value v_I = Math_min({Sub(v_Count, Value(1.0)), Math_floor({Mul(v_T, v_Count)})});
Value v_F = Sub(Mul(v_T, v_Count), v_I);
Value v_Slope = MakeFn([=](const Value& Self_, Args A_) mutable -> Value {
Value v_K = A_[0];
if (Le(v_K, Value(0.0))) {
return (SEq(v_Column, Value(0.0)) ? Value(Sub(GetIndex(GetIndex(v_Rows, Value(1.0)), Value(0.0)), GetIndex(GetIndex(v_Rows, Value(0.0)), Value(0.0)))) : Value(Value(0.0)));
}
if (Ge(v_K, v_Count)) {
return (SEq(v_Column, Value(0.0)) ? Value(Value(0.0)) : Value(Mul((Sub(GetIndex(GetIndex(v_Rows, v_Count), v_Column), GetIndex(GetIndex(v_Rows, Sub(v_Count, Value(1.0))), v_Column))), Value(1.4))));
}
Value v_A2 = Sub(GetIndex(GetIndex(v_Rows, v_K), v_Column), GetIndex(GetIndex(v_Rows, Sub(v_K, Value(1.0))), v_Column));
Value v_B2 = Sub(GetIndex(GetIndex(v_Rows, Add(v_K, Value(1.0))), v_Column), GetIndex(GetIndex(v_Rows, v_K), v_Column));
return (Le(Mul(v_A2, v_B2), Value(0.0)) ? Value(Value(0.0)) : Value(Div(Mul(Mul(Value(2.0), v_A2), v_B2), (Add(v_A2, v_B2)))));
return Value();
});
Value v_A = GetIndex(GetIndex(v_Rows, v_I), v_Column);
Value v_B = GetIndex(GetIndex(v_Rows, Add(v_I, Value(1.0))), v_Column);
Value v_F2 = Mul(v_F, v_F);
Value v_F3 = Mul(v_F2, v_F);
return Add(P2{Add(P2{Add(P2{Mul(v_A, (Add(Sub(Mul(Value(2.0), v_F3), Mul(Value(3.0), v_F2)), Value(1.0)))), Mul(P2{Call(v_Slope, Value(), {v_I}), (Add(Sub(v_F3, Mul(Value(2.0), v_F2)), v_F))})}), Mul(v_B, (Add(Mul(Neg(Value(2.0)), v_F3), Mul(Value(3.0), v_F2))))}), Mul(P2{Call(v_Slope, Value(), {Add(v_I, Value(1.0))}), (Sub(v_F3, v_F2))})});
return Value();
}

static Value F_ConstructEndRows(const Value& This, Args A_)
{
Value v_End = A_[0];
Value v_HalfWidth = A_[1];
Value v_Height = A_[2];
Value v_Spacing = A_[3];
Value v_Dense = MakeArray(Args());
Value v_Rows = GetIndex(g_NoseRows, Get(v_End, K_Style));
Value v_Samples = Value(900.0);
{
Value v_I = Value(0.0);
for (; Le(v_I, v_Samples); PostAdd(v_I, 1.0)) {
{
Value v_T = Div(v_I, v_Samples);
if (Truthy(v_Rows)) {
{
CallMethod(v_Dense, K_push, {MakeObject({{K_Push, F_MonotoneRead(Value(), {v_Rows, Value(0.0), v_T})}, {K_Top, F_MonotoneRead(Value(), {v_Rows, Value(1.0), v_T})}, {K_Bottom, F_MonotoneRead(Value(), {v_Rows, Value(2.0), v_T})}, {K_Width, F_MonotoneRead(Value(), {v_Rows, Value(3.0), v_T})}, {K_Round, F_MonotoneRead(Value(), {v_Rows, Value(4.0), v_T})}})});
continue;
}
}
Value t335_ = GetIndex(g_BluntExponents, Get(v_End, K_Style));
Value v_PushN = GetIndex(t335_, Value(0.0));
Value v_PlanDefault = GetIndex(t335_, Value(1.0));
Value v_RiseN = GetIndex(t335_, Value(2.0));
Value v_PlanN = ([&]() -> Value { Value l_ = Get(v_End, K_Blunt); if (!IsNullish(l_)) return l_; return v_PlanDefault; }());
Value v_Width = Math_max({Value(0.0), Sub(Value(1.0), Pow(v_T, Value(3.2)))});
Value v_Rise = Pow(v_Width, (Div(v_PlanN, v_RiseN)));
CallMethod(v_Dense, K_push, {MakeObject({{K_Push, Pow((Sub(Value(1.0), Pow(v_Width, v_PlanN))), (Div(Value(1.0), v_PushN)))}, {K_Width, v_Width}, {K_Top, Add(Value(0.46), Mul(Value(0.54), v_Rise))}, {K_Bottom, Sub(Value(0.46), Mul(Value(0.46), v_Rise))}, {K_Round, ((SEq(Get(v_End, K_Style), S_43) || SEq(Get(v_End, K_Style), S_85)) ? Value(Mul((Sub(Value(1.0), v_Width)), Value(0.7))) : Value(Value(0.0)))}})});
}
}
}
Value v_Reach = MakeArray({Value(0.0)});
Value v_Step = MakeFn([=](const Value& Self_, Args A_) mutable -> Value {
Value v_A = A_[0];
Value v_B = A_[1];
return MakeArray({Mul((Sub(Get(v_B, K_Push), Get(v_A, K_Push))), Get(v_End, K_Reach)), Math_max({Mul(P2{Math_abs({Sub(Get(v_B, K_Width), Get(v_A, K_Width))}), v_HalfWidth}), Mul(P2{Math_abs({Sub(Get(v_B, K_Top), Get(v_A, K_Top))}), v_Height})})});
return Value();
});
{
Value v_I = Value(1.0);
for (; Le(v_I, v_Samples); PostAdd(v_I, 1.0)) {
{
Value t336_ = Call(v_Step, Value(), {GetIndex(v_Dense, Sub(v_I, Value(1.0))), GetIndex(v_Dense, v_I)});
Value v_Dx = GetIndex(t336_, Value(0.0));
Value v_Dw = GetIndex(t336_, Value(1.0));
Value v_Turn = Value(0.0);
if (Lt(v_I, v_Samples)) {
{
Value t337_ = Call(v_Step, Value(), {GetIndex(v_Dense, v_I), GetIndex(v_Dense, Add(v_I, Value(1.0)))});
Value v_Ex = GetIndex(t337_, Value(0.0));
Value v_Ew = GetIndex(t337_, Value(1.0));
(v_Turn = Math_abs({Sub(P2{Math_atan2({v_Dw, v_Dx}), Math_atan2({v_Ew, v_Ex})})}));
}
}
CallMethod(v_Reach, K_push, {Add(P2{Add(P2{GetIndex(v_Reach, Sub(v_I, Value(1.0))), Math_hypot({v_Dx, v_Dw})}), Mul(v_Turn, Value(0.32))})});
}
}
}
Value v_Total = GetIndex(v_Reach, v_Samples);
Value v_Count = Math_max({Value(10.0), Math_ceil({Div(v_Total, v_Spacing)})});
Value v_Out = MakeArray(Args());
Value v_Cursor = Value(0.0);
{
Value v_K = Value(1.0);
for (; Le(v_K, v_Count); PostAdd(v_K, 1.0)) {
{
Value v_Goal = Div(Mul(v_Total, v_K), v_Count);
while ((Lt(v_Cursor, Sub(v_Samples, Value(1.0))) && Lt(GetIndex(v_Reach, Add(v_Cursor, Value(1.0))), v_Goal))) {
PostAdd(v_Cursor, 1.0);
}
Value v_F = Math_min({Value(1.0), Div(P2{(Sub(v_Goal, GetIndex(v_Reach, v_Cursor))), Math_max({Value(1e-9), Sub(GetIndex(v_Reach, Add(v_Cursor, Value(1.0))), GetIndex(v_Reach, v_Cursor))})})});
Value v_A = GetIndex(v_Dense, v_Cursor);
Value v_B = GetIndex(v_Dense, Add(v_Cursor, Value(1.0)));
Value v_Mix = MakeFn([=](const Value& Self_, Args A_) mutable -> Value {
Value v_P = A_[0];
Value v_Q = A_[1];
return Add(v_P, Mul((Sub(v_Q, v_P)), v_F));
return Value();
});
CallMethod(v_Out, K_push, {MakeObject({{K_Push, Call(v_Mix, Value(), {Get(v_A, K_Push), Get(v_B, K_Push)})}, {K_Top, Call(v_Mix, Value(), {Get(v_A, K_Top), Get(v_B, K_Top)})}, {K_Bottom, Call(v_Mix, Value(), {Get(v_A, K_Bottom), Get(v_B, K_Bottom)})}, {K_Width, Call(v_Mix, Value(), {Get(v_A, K_Width), Get(v_B, K_Width)})}, {K_Round, Call(v_Mix, Value(), {Get(v_A, K_Round), Get(v_B, K_Round)})}})});
}
}
}
return v_Out;
return Value();
}

static Value F_ResolveSeat(const Value& This, Args A_)
{
Value v_S = A_[0];
return MakeObject({{K_Colour, CallMethod(v_S, K_Choose, {g_SeatFabrics})}, {K_Roughness, Value(0.92)}, {K_Metalness, Value(0.0)}});
return Value();
}

static Value F_PreWarGenes(const Value& This, Args A_)
{
Value v_S = A_[0];
Value v_Clerestory = CallMethod(v_S, K_Chance, {Value(0.72)});
Value v_RoofY = CallMethod(v_S, K_Range, {Value(4.05), Value(4.3)});
return MakeObject({{K_Era, S_32}, {K_Width, CallMethod(v_S, K_Range, {Value(2.88), Value(3.06)})}, {K_SillY, CallMethod(v_S, K_Range, {Value(0.96), Value(1.04)})}, {K_FloorY, Value(1.24)}, {K_RoofY, v_RoofY}, {K_CantrailY, CallMethod(v_S, K_Range, {Value(3.18), Value(3.34)})}, {K_RoofExponent, CallMethod(v_S, K_Range, {Value(1.95), Value(2.3)})}, {K_SillInset, CallMethod(v_S, K_Range, {Value(0.0), Value(0.05)})}, {K_CantInset, CallMethod(v_S, K_Range, {Value(0.0), Value(0.03)})}, {K_Clerestory, (Truthy(v_Clerestory) ? Value(MakeObject({{K_Width, CallMethod(v_S, K_Range, {Value(1.5), Value(1.85)})}, {K_Height, CallMethod(v_S, K_Range, {Value(0.42), Value(0.52)})}})) : Value(Value()))}, {K_WindowWidth, CallMethod(v_S, K_Range, {Value(0.62), Value(1.02)})}, {K_WindowPitch, CallMethod(v_S, K_Range, {Value(1.12), Value(1.4)})}, {K_WindowLow, Value(1.98)}, {K_WindowHigh, CallMethod(v_S, K_Range, {Value(2.78), Value(2.92)})}, {K_WindowRadius, Value(0.03)}, {K_WindowArch, (Truthy(CallMethod(v_S, K_Chance, {Value(0.45)})) ? Value(CallMethod(v_S, K_Range, {Value(0.05), Value(0.16)})) : Value(Value(0.0)))}, {K_WindowSkew, Value(0.0)}, {K_Thickness, Value(0.09)}, {K_Seat, F_ResolveSeat(Value(), {v_S})}, {K_Trim, (Truthy(CallMethod(v_S, K_Chance, {Value(0.5)})) ? Value(Get(g_Finishes, K_TimberDark)) : Value(Get(g_Finishes, K_Brass)))}, {K_WireY, Value(5.5)}, {K_Reliefs, MakeFn([=](const Value& Self_, Args A_) mutable -> Value {
return MakeArray(Args());
return Value();
})}});
return Value();
}

static Value F_PostWarGenes(const Value& This, Args A_)
{
Value v_S = A_[0];
Value v_Fluted = A_[1];
Value v_SillY = CallMethod(v_S, K_Range, {Value(0.86), Value(0.96)});
Value v_FluteTop = CallMethod(v_S, K_Range, {Value(1.62), Value(1.86)});
return MakeObject({{K_Era, S_33}, {K_Width, CallMethod(v_S, K_Range, {Value(2.84), Value(3.04)})}, {K_SillY, v_SillY}, {K_FloorY, Value(1.22)}, {K_RoofY, CallMethod(v_S, K_Range, {Value(3.95), Value(4.15)})}, {K_CantrailY, CallMethod(v_S, K_Range, {Value(3.02), Value(3.18)})}, {K_RoofExponent, CallMethod(v_S, K_Range, {Value(2.0), Value(2.5)})}, {K_SillInset, CallMethod(v_S, K_Range, {Value(0.04), Value(0.14)})}, {K_CantInset, CallMethod(v_S, K_Range, {Value(0.02), Value(0.07)})}, {K_WindowWidth, CallMethod(v_S, K_Range, {Value(0.95), Value(1.5)})}, {K_WindowPitch, CallMethod(v_S, K_Range, {Value(1.62), Value(1.95)})}, {K_WindowLow, Value(1.98)}, {K_WindowHigh, CallMethod(v_S, K_Range, {Value(2.72), Value(2.86)})}, {K_WindowRadius, CallMethod(v_S, K_Range, {Value(0.06), Value(0.16)})}, {K_WindowArch, Value(0.0)}, {K_WindowSkew, Value(0.0)}, {K_Thickness, Value(0.08)}, {K_Seat, F_ResolveSeat(Value(), {v_S})}, {K_Trim, (Truthy(v_Fluted) ? Value(Get(g_Finishes, K_Stainless)) : Value(CallMethod(v_S, K_Choose, {MakeArray({Get(g_Finishes, K_Aluminium), Get(g_Finishes, K_Rubber), Get(g_Finishes, K_Chrome)})})))}, {K_WireY, Value(5.5)}, {K_Reliefs, MakeFn([=](const Value& Self_, Args A_) mutable -> Value {
Value v_Low = A_[0];
Value v_High = A_[1];
Value();
Value();
return (Truthy(v_Fluted) ? Value(MakeArray({MakeObject({{K_Direction, S_153}, {K_From, Add(v_SillY, Value(0.12))}, {K_To, v_FluteTop}, {K_Pitch, Value(0.075)}, {K_Depth, Value(0.014)}}), MakeObject({{K_Direction, S_153}, {K_From, Value(2.96)}, {K_To, Value(3.08)}, {K_Pitch, Value(0.04)}, {K_Depth, Value(0.009)}})})) : Value(MakeArray(Args())));
return Value();
})}});
return Value();
}

static Value F_ModernGenes(const Value& This, Args A_)
{
Value v_S = A_[0];
Value v_Category = A_[1];
Value v_Metro = Value(SEq(v_Category, S_137));
Value v_HighSpeed2 = Value(SEq(v_Category, S_154));
Value v_Bilevel2 = Value(SEq(v_Category, S_155));
Value v_FloorY = (Truthy(v_Metro) ? Value(Value(1.05)) : Value((Truthy(v_HighSpeed2) ? Value(Value(1.18)) : Value((Truthy(v_Bilevel2) ? Value(Value(0.62)) : Value(CallMethod(v_S, K_Choose, {MakeArray({Value(0.62), Value(0.82), Value(1.12)})})))))));
Value v_Low = (Truthy(v_Bilevel2) ? Value(Value(1.28)) : Value(Add(v_FloorY, ((Truthy(v_HighSpeed2) ? Value(Value(0.74)) : Value(Value(0.78)))))));
Value v_Band = (Truthy(v_Metro) ? Value(CallMethod(v_S, K_Range, {Value(0.78), Value(0.92)})) : Value((Truthy(v_HighSpeed2) ? Value(CallMethod(v_S, K_Range, {Value(0.62), Value(0.74)})) : Value(CallMethod(v_S, K_Range, {Value(0.8), Value(0.98)})))));
return MakeObject({{K_Era, S_30}, {K_Width, (Truthy(v_Metro) ? Value(CallMethod(v_S, K_Range, {Value(2.55), Value(2.88)})) : Value(CallMethod(v_S, K_Range, {Value(2.8), Value(2.96)})))}, {K_SillY, (Truthy(v_Metro) ? Value(Value(0.78)) : Value((Truthy(v_HighSpeed2) ? Value(Value(0.34)) : Value(Value(0.44)))))}, {K_FloorY, v_FloorY}, {K_RoofY, (Truthy(v_Metro) ? Value(CallMethod(v_S, K_Range, {Value(3.5), Value(3.72)})) : Value((Truthy(v_HighSpeed2) ? Value(CallMethod(v_S, K_Range, {Value(3.68), Value(3.92)})) : Value((Truthy(v_Bilevel2) ? Value(CallMethod(v_S, K_Range, {Value(4.5), Value(4.64)})) : Value(CallMethod(v_S, K_Range, {Value(3.92), Value(4.2)})))))))}, {K_CantrailY, (Truthy(v_Metro) ? Value(Value(2.95)) : Value((Truthy(v_HighSpeed2) ? Value(Value(2.78)) : Value((Truthy(v_Bilevel2) ? Value(Value(3.42)) : Value(Value(3.2)))))))}, {K_RoofExponent, (Truthy(v_Metro) ? Value(CallMethod(v_S, K_Range, {Value(2.6), Value(4.0)})) : Value((Truthy(v_HighSpeed2) ? Value(CallMethod(v_S, K_Range, {Value(2.0), Value(2.4)})) : Value(CallMethod(v_S, K_Range, {Value(2.6), Value(3.8)})))))}, {K_SillInset, CallMethod(v_S, K_Range, {Value(0.06), Value(0.2)})}, {K_CantInset, CallMethod(v_S, K_Range, {Value(0.04), Value(0.16)})}, {K_WindowWidth, CallMethod(v_S, K_Range, {Value(1.1), Value(1.72)})}, {K_WindowPitch, CallMethod(v_S, K_Range, {Value(1.78), Value(2.05)})}, {K_WindowLow, v_Low}, {K_WindowHigh, Add(v_Low, v_Band)}, {K_WindowRadius, CallMethod(v_S, K_Range, {Value(0.09), Value(0.2)})}, {K_WindowArch, Value(0.0)}, {K_WindowSkew, ((SEq(v_Category, S_156) && Truthy(CallMethod(v_S, K_Chance, {Value(0.25)}))) ? Value(CallMethod(v_S, K_Range, {Neg(Value(0.22)), Value(0.22)})) : Value(Value(0.0)))}, {K_UpperWindows, (Truthy(v_Bilevel2) ? Value(MakeObject({{K_Low, Value(2.76)}, {K_High, Value(3.36)}})) : Value(Value()))}, {K_Thickness, Value(0.09)}, {K_Seat, F_ResolveSeat(Value(), {v_S})}, {K_Trim, Get(g_Finishes, K_Rubber)}, {K_WireY, Value(5.4)}, {K_Reliefs, MakeFn([=](const Value& Self_, Args A_) mutable -> Value {
return MakeArray(Args());
return Value();
})}});
return Value();
}

static Value F_TramGenes(const Value& This, Args A_)
{
Value v_S = A_[0];
Value v_Period = A_[1];
Value v_Early = ([&]() -> Value { Value l_ = Value(SEq(v_Period, S_157)); if (Truthy(l_)) return l_; return Value(SEq(v_Period, S_158)); }());
Value v_LowFloor = Value(SEq(v_Period, S_159));
Value v_FloorY = (Truthy(v_LowFloor) ? Value(Value(0.36)) : Value((SEq(v_Period, S_157) ? Value(Value(0.92)) : Value(Value(0.86)))));
Value v_SillY = (Truthy(v_LowFloor) ? Value(CallMethod(v_S, K_Range, {Value(0.17), Value(0.24)})) : Value((SEq(v_Period, S_157) ? Value(Value(0.74)) : Value(CallMethod(v_S, K_Range, {Value(0.4), Value(0.56)})))));
Value v_Low = (Truthy(v_LowFloor) ? Value(CallMethod(v_S, K_Range, {Value(1.0), Value(1.15)})) : Value(Add(P2{v_FloorY, CallMethod(v_S, K_Range, {Value(0.72), Value(0.8)})})));
return MakeObject({{K_Era, (Truthy(v_Early) ? Value(S_32) : Value((SEq(v_Period, S_159) ? Value(S_30) : Value(S_33))))}, {K_Width, (Truthy(v_LowFloor) ? Value(CallMethod(v_S, K_Choose, {MakeArray({Value(2.4), Value(2.55), Value(2.65)})})) : Value(CallMethod(v_S, K_Range, {Value(2.18), Value(2.52)})))}, {K_SillY, v_SillY}, {K_FloorY, v_FloorY}, {K_RoofY, (SEq(v_Period, S_157) ? Value(CallMethod(v_S, K_Range, {Value(3.3), Value(3.5)})) : Value(CallMethod(v_S, K_Range, {Value(3.1), Value(3.3)})))}, {K_CantrailY, (Truthy(v_LowFloor) ? Value(CallMethod(v_S, K_Range, {Value(2.42), Value(2.52)})) : Value((SEq(v_Period, S_157) ? Value(Value(2.72)) : Value(Value(2.66)))))}, {K_RoofExponent, (Truthy(v_LowFloor) ? Value(CallMethod(v_S, K_Range, {Value(3.0), Value(5.0)})) : Value(CallMethod(v_S, K_Range, {Value(2.0), Value(2.6)})))}, {K_SillInset, (Truthy(v_Early) ? Value(CallMethod(v_S, K_Range, {Value(0.05), Value(0.16)})) : Value(CallMethod(v_S, K_Range, {Value(0.04), Value(0.12)})))}, {K_CantInset, (Truthy(v_LowFloor) ? Value(CallMethod(v_S, K_Range, {Value(0.05), Value(0.16)})) : Value(CallMethod(v_S, K_Range, {Value(0.02), Value(0.08)})))}, {K_Clerestory, ((SEq(v_Period, S_157) && Truthy(CallMethod(v_S, K_Chance, {Value(0.75)}))) ? Value(MakeObject({{K_Width, CallMethod(v_S, K_Range, {Value(1.05), Value(1.3)})}, {K_Height, Value(0.36)}})) : Value(Value()))}, {K_WindowWidth, (Truthy(v_LowFloor) ? Value(CallMethod(v_S, K_Range, {Value(1.15), Value(1.7)})) : Value(CallMethod(v_S, K_Range, {Value(0.72), Value(1.12)})))}, {K_WindowPitch, (Truthy(v_LowFloor) ? Value(CallMethod(v_S, K_Range, {Value(1.8), Value(2.0)})) : Value(CallMethod(v_S, K_Range, {Value(1.0), Value(1.32)})))}, {K_WindowLow, v_Low}, {K_WindowHigh, (Truthy(v_LowFloor) ? Value(Value(2.3)) : Value(Add(P2{v_Low, CallMethod(v_S, K_Range, {Value(0.72), Value(0.86)})})))}, {K_WindowRadius, (Truthy(v_Early) ? Value(Value(0.03)) : Value(CallMethod(v_S, K_Range, {Value(0.07), Value(0.15)})))}, {K_WindowArch, ((SEq(v_Period, S_157) && Truthy(CallMethod(v_S, K_Chance, {Value(0.6)}))) ? Value(CallMethod(v_S, K_Range, {Value(0.06), Value(0.13)})) : Value(Value(0.0)))}, {K_WindowSkew, Value(0.0)}, {K_Thickness, Value(0.075)}, {K_Seat, F_ResolveSeat(Value(), {v_S})}, {K_Trim, (Truthy(v_Early) ? Value(Get(g_Finishes, K_TimberDark)) : Value(CallMethod(v_S, K_Choose, {MakeArray({Get(g_Finishes, K_Rubber), Get(g_Finishes, K_Aluminium)})})))}, {K_WireY, Value(5.3)}, {K_Reliefs, MakeFn([=](const Value& Self_, Args A_) mutable -> Value {
return MakeArray(Args());
return Value();
})}});
return Value();
}

static Value F_StandardOptions(const Value& This, Args A_)
{
Value v_D = A_[0];
Value v_Label = A_[1];
Value v_Length = A_[2];
Value v_Doors = A_[3];
Value v_BogieInset = A_[4];
Value v_G = Get(v_D, K_Genes);
return MakeObject({{K_Label, v_Label}, {K_Length, v_Length}, {K_Front, Call(g_Wall, Value(), Args())}, {K_Rear, Call(g_Wall, Value(), Args())}, {K_Doors, v_Doors}, {K_Bogie, Get(v_D, K_Bogie)}, {K_BogieX, MakeArray({Sub(Div(v_Length, Value(2.0)), v_BogieInset), Add(Div(Neg(v_Length), Value(2.0)), v_BogieInset)})}, {K_Couplings, MakeObject({{K_Front, Get(v_D, K_Coupling)}, {K_Rear, Get(v_D, K_Coupling)}})}, {K_Gangway, Get(v_D, K_Gangway)}, {K_CabFront, Value(false)}, {K_CabRear, Value(false)}, {K_Layout, S_160}, {K_Windshield, MakeObject({{K_Low, Add(Get(v_G, K_FloorY), Value(0.98))}, {K_High, Math_min({Sub(Get(v_G, K_CantrailY), Value(0.05)), Add(Get(v_G, K_FloorY), Value(1.95))})}, {K_Split, Get(v_D, K_Split)}, {K_Margin, Value(0.2)}, {K_Taper, Value(0.08)}})}, {K_Skirted, Value(Lt(Get(v_G, K_SillY), Value(0.7)))}, {K_Lettering, MakeArray({MakeObject({{K_Category, S_67}, {K_X, Mul(Neg(v_Length), Value(0.36))}, {K_Y, Sub(Get(v_G, K_WindowLow), Value(0.34))}, {K_Height, Value(0.17)}, {K_Side, Value(0.0)}}), MakeObject({{K_Category, S_71}, {K_X, Mul(v_Length, Value(0.3))}, {K_Y, Add(Get(v_G, K_SillY), Value(0.26))}, {K_Height, Value(0.07)}, {K_Side, Value(0.0)}})})}});
return Value();
}

static Value F_RowOfRivets(const Value& This, Args A_)
{
Value v_A = A_[0];
Value v_G = A_[1];
Value v_HalfAt = A_[2];
Value v_Low = A_[3];
Value v_High = A_[4];
Value v_Heights = A_[5];
Value v_Pitch = A_[6];
Set(v_A, K_Finish, ([&]() -> Value { Value o_ = NewObject(); Assign(o_, Get(g_Finishes, K_Paint)); return o_; }()));
Value();
{
Value t338_ = Iter(v_Heights);
for (size_t t339_ = 0u; t339_ < Length(t338_); ++t339_) {
Value v_Y = ElementAt(t338_, t339_);
{
Value t340_ = Iter(MakeArray({Neg(Value(1.0)), Value(1.0)}));
for (size_t t341_ = 0u; t341_ < Length(t340_); ++t341_) {
Value v_Side = ElementAt(t340_, t341_);
F_RivetRow(Value(), {v_A, MakeArray({v_Low, v_Y, Mul(P2{v_Side, Call(v_HalfAt, Value(), {v_Y})})}), MakeArray({v_High, v_Y, Mul(P2{v_Side, Call(v_HalfAt, Value(), {v_Y})})}), v_Pitch, MakeArray({Value(0.0), Value(0.0), v_Side})});
}
}
}
}
return Value();
}

static Value F_Design(const Value& This, Args A_)
{
Value v_S = A_[0];
Value v_Genes = A_[1];
Value v_Bogie = A_[2];
Value v_Coupling = A_[3];
Value v_Gangway = A_[4];
Value v_NoseSet = A_[5];
if (IsUndef(v_NoseSet)) v_NoseSet = MakeArray({S_85});
Value v_N = CallMethod(v_S, K_Branch, {S_193});
Value v_Style = CallMethod(v_N, K_Choose, {v_NoseSet});
Value v_Reach = ([&]() -> Value { Value l_ = GetIndex(P2{MakeObject({{K_Wedge, CallMethod(v_N, K_Range, {Value(3.4), Value(5.2)})}, {K_Duckbill, CallMethod(v_N, K_Range, {Value(6.2), Value(8.6)})}, {K_Cab, CallMethod(v_N, K_Range, {Value(0.6), Value(1.15)})}, {K_Bowed, CallMethod(v_N, K_Range, {Value(0.32), Value(0.6)})}, {K_Tram, CallMethod(v_N, K_Range, {Value(0.75), Value(1.25)})}}), v_Style}); if (!IsNullish(l_)) return l_; return Value(0.8); }());
Value v_Short = ([&]() -> Value { Value l_ = Value(!SEq(v_Style, S_191)); if (!Truthy(l_)) return l_; return Value(!SEq(v_Style, S_192)); }());
Value v_Nose = MakeObject({{K_Style, v_Style}, {K_Reach, v_Reach}, {K_Rake, (Truthy(v_Short) ? Value(CallMethod(v_N, K_Range, {Value(0.05), Mul(v_Reach, Value(0.75))})) : Value(Value(0.0)))}, {K_Chin, (Truthy(v_Short) ? Value(CallMethod(v_N, K_Range, {Value(0.0), Value(0.16)})) : Value(Value(0.0)))}});
return MakeObject({{K_Genes, v_Genes}, {K_Stream, v_S}, {K_Bogie, v_Bogie}, {K_Coupling, v_Coupling}, {K_Gangway, v_Gangway}, {K_Nose, v_Nose}, {K_Split, CallMethod(v_N, K_Choose, {MakeArray({Value(1.0), Value(2.0), Value(3.0)})})}, {K_Livery, S_194}});
return Value();
}

static Value F_SteamCoupling(const Value& This, Args A_)
{
Value v_S = A_[0];
Value v_Knuckle = CallMethod(MethodCall{CallMethod(v_S, K_Branch, {S_200}), K_Chance, {Value(0.5)}});
return MakeObject({{K_Coupling, (Truthy(v_Knuckle) ? Value(S_56) : Value(S_57))}, {K_Pilot, v_Knuckle}});
return Value();
}

static Value F_ResolveConsist(const Value& This, Args A_)
{
Value v_Seed = A_[0];
Value v_Names = Object_keys({g_Consists});
return GetIndex(P2{v_Names, Math_floor({Mul(P2{Call(g_SeedPhase, Value(), {v_Seed, Value(0.6180339887), Value(0.17)}), Get(v_Names, K_length)})})});
return Value();
}

static Value F_CubicWeights(const Value& This, Args A_)
{
Value v_T = A_[0];
Value v_Out = A_[1];
Value v_T2 = Mul(v_T, v_T);
Value v_T3 = Mul(v_T2, v_T);
SetIndex(P3{v_Out, Value(0.0), Sub(Add(Mul(Neg(Value(0.5)), v_T3), v_T2), Mul(Value(0.5), v_T))});
SetIndex(P3{v_Out, Value(1.0), Add(Sub(Mul(Value(1.5), v_T3), Mul(Value(2.5), v_T2)), Value(1.0))});
SetIndex(P3{v_Out, Value(2.0), Add(Add(Mul(Neg(Value(1.5)), v_T3), Mul(Value(2.0), v_T2)), Mul(Value(0.5), v_T))});
SetIndex(P3{v_Out, Value(3.0), Sub(Mul(Value(0.5), v_T3), Mul(Value(0.5), v_T2))});
return Value();
}

static Value F_SquareParameter(const Value& This, Args A_)
{
Value v_A = A_[0];
Value v_B = A_[1];
if (Ge(P2{Math_abs({v_B}), Math_abs({v_A})})) {
{
if (Lt(v_B, Value(0.0))) {
return (Ge(v_A, Value(0.0)) ? Value(Div(v_A, Neg(v_B))) : Value(Add(Value(8.0), Div(v_A, Neg(v_B)))));
}
return Sub(Value(4.0), Div(v_A, v_B));
}
}
return (Gt(v_A, Value(0.0)) ? Value(Add(Value(2.0), Div(v_B, v_A))) : Value(Sub(Value(6.0), Div(v_B, Neg(v_A)))));
return Value();
}

static Value F_RuptureRaggedness(const Value& This, Args A_)
{
Value v_X = A_[0];
Value v_Y = A_[1];
Value v_Z = A_[2];
return Add(P2{Mul(P2{(Sub(P2{F_SmoothNoise3(Value(), {Mul(v_X, Value(5.3)), Mul(v_Y, Value(5.3)), Mul(v_Z, Value(5.3))}), Value(0.5)})), Value(0.42)}), Mul(P2{(Sub(P2{F_SmoothNoise3(Value(), {Mul(v_X, Value(17.0)), Mul(v_Y, Value(21.0)), Mul(v_Z, Value(17.0))}), Value(0.5)})), Value(0.2)})});
return Value();
}

static Value F_GroundHeight(const Value& This, Args A_)
{
Value v_Ground = A_[0];
Value v_Lateral = A_[1];
Value v_Z = Math_abs({v_Lateral});
if (SEq(v_Ground, S_318)) {
return (Gt(v_Z, Value(6.4)) ? Value(Value(0.14)) : Value(Value(0.0)));
}
if (Lt(v_Z, Value(1.85))) {
return Neg(Value(0.16));
}
if (Lt(v_Z, Value(3.7))) {
{
Value v_T = Div((Sub(v_Z, Value(1.85))), Value(1.85));
return Sub(Neg(Value(0.16)), Mul(Mul(Mul(Value(1.04), v_T), v_T), (Sub(Value(3.0), Mul(Value(2.0), v_T)))));
}
}
return Neg(Value(1.2));
return Value();
}

static Value F_SettleSection(const Value& This, Args A_)
{
Value v_B = A_[0];
Value v_Ground = A_[1];
Value v_Lateral = A_[2];
Value v_Roll = A_[3];
Value v_C = Math_cos({v_Roll});
Value v_S = Math_sin({v_Roll});
Value v_Rise = Neg(Value(std::numeric_limits<double>::infinity()));
{
Value t378_ = Iter(MakeArray({MakeArray({Value(0.72), Value(0.05)}), MakeArray({Neg(Value(0.72)), Value(0.05)}), MakeArray({Get(v_B, K_HalfWidth), Get(v_B, K_SillY)}), MakeArray({Neg(Get(v_B, K_HalfWidth)), Get(v_B, K_SillY)}), MakeArray({Get(v_B, K_HalfWidth), Mul(Get(v_B, K_RoofY), Value(0.76))}), MakeArray({Neg(Get(v_B, K_HalfWidth)), Mul(Get(v_B, K_RoofY), Value(0.76))}), MakeArray({Mul(Get(v_B, K_HalfWidth), Value(0.6)), Get(v_B, K_RoofY)}), MakeArray({Mul(Neg(Get(v_B, K_HalfWidth)), Value(0.6)), Get(v_B, K_RoofY)})}));
for (size_t t379_ = 0u; t379_ < Length(t378_); ++t379_) {
Value t380_ = ElementAt(t378_, t379_);
Value v_Z = GetIndex(t380_, Value(0.0));
Value v_Y = GetIndex(t380_, Value(1.0));
{
Value v_Pz = Sub(Mul(v_Z, v_C), Mul(v_Y, v_S));
Value v_Py = Add(Mul(v_Z, v_S), Mul(v_Y, v_C));
(v_Rise = Math_max({v_Rise, Sub(P2{F_GroundHeight(Value(), {v_Ground, Add(v_Lateral, v_Pz)}), v_Py})}));
}
}
}
return MakeObject({{K_Rise, v_Rise}, {K_Energy, Add(v_Rise, Mul(Mul(Get(v_B, K_RoofY), Value(0.4)), v_C))}});
return Value();
}

static Value F_DescendRoll(const Value& This, Args A_)
{
Value v_B = A_[0];
Value v_Ground = A_[1];
Value v_Lateral = A_[2];
Value v_Start = A_[3];
Value v_Roll = v_Start;
Value v_Energy = Get(F_SettleSection(Value(), {v_B, v_Ground, v_Lateral, v_Roll}), K_Energy);
Value v_Step = Div(Value(3.141592653589793), Value(180.0));
{
Value v_I = Value(0.0);
for (; Lt(v_I, Value(90.0)); PostAdd(v_I, 1.0)) {
{
Value v_Left = Get(F_SettleSection(Value(), {v_B, v_Ground, v_Lateral, Sub(v_Roll, v_Step)}), K_Energy);
Value v_Right = Get(F_SettleSection(Value(), {v_B, v_Ground, v_Lateral, Add(v_Roll, v_Step)}), K_Energy);
if ((Ge(v_Left, v_Energy) && Ge(v_Right, v_Energy))) {
break;
}
(v_Roll = Add(P2{v_Roll, (Lt(v_Left, v_Right) ? Value(Neg(v_Step)) : Value(v_Step))}));
(v_Energy = Math_min({v_Left, v_Right}));
}
}
}
return v_Roll;
return Value();
}

static Value F_SettleWreck(const Value& This, Args A_)
{
Value v_Bodies = A_[0];
Value v_Stance = A_[1];
Value v_Severity = A_[2];
Value v_Ground = A_[3];
Value v_S = A_[4];
if (SEq(v_Stance, S_308)) {
return CallMethod(v_Bodies, K_map, {MakeFn([=](const Value& Self_, Args A_) mutable -> Value {
return Null();
return Value();
})});
}
Value v_Count = Get(v_Bodies, K_length);
Value v_Epicentre = (SEq(v_Stance, S_314) ? Value(Value(0.4)) : Value((Le(v_Count, Value(2.0)) ? Value(Div((Sub(v_Count, Value(1.0))), Value(2.0))) : Value(Mul(P2{CallMethod(v_S, K_Range, {Value(0.25), Value(0.6)}), (Sub(v_Count, Value(1.0)))})))));
Value v_Spread = (SEq(v_Stance, S_314) ? Value(Value(1.6)) : Value(Add(P2{Value(1.4), Mul(P2{v_Severity, Math_max({Value(1.4), Mul(v_Count, Value(0.3))})})})));
Value v_Amplitude = Mul(Mul(GetIndex(MakeObject({{K_Derailed, Value(1.9)}, {K_Tilted, Value(2.6)}, {K_Overturned, Value(3.9)}, {K_Collided, Value(2.0)}, {K_Jackknifed, Value(6.2)}}), v_Stance), (Add(Value(0.45), Mul(Value(0.55), v_Severity)))), ((SEq(v_Ground, S_318) ? Value(Value(0.62)) : Value(Value(1.0)))));
Value v_Leaning = (Truthy(CallMethod(v_S, K_Chance, {Value(0.5)})) ? Value(Value(1.0)) : Value(Neg(Value(1.0))));
Value v_Joints = Array_from({MakeObject({{K_length, Add(v_Count, Value(1.0))}}), MakeFn([=](const Value& Self_, Args A_) mutable -> Value {
Value v__ = A_[0];
Value v_J = A_[1];
Value v_Reach = Math_exp({Neg((Pow((Div((Sub(Sub(v_J, Value(0.5)), v_Epicentre)), v_Spread)), Value(2.0))))});
if (Lt(v_Reach, Value(0.14))) {
return Value(0.0);
}
Value v_Zigzag = ((SEq(v_Stance, S_312) || SEq(v_Stance, S_313)) ? Value(Mul(P2{v_Leaning, (Add(P2{CallMethod(v_S, K_Range, {Value(0.6), Value(1.15)}), ((Truthy(Mod(v_J, Value(2.0))) ? Value(Value(0.28)) : Value(Neg(Value(0.28)))))}))})) : Value(Mul(P2{Mul(((Truthy(Mod(v_J, Value(2.0))) ? Value(Value(1.0)) : Value(Neg(Value(1.0))))), v_Leaning), CallMethod(v_S, K_Range, {Value(0.7), Value(1.15)})})));
return Mul(Mul(v_Zigzag, v_Amplitude), v_Reach);
return Value();
})});
Value v_Out = MakeArray(Args());
Value v_Gather = Value(0.0);
{
Value v_I = Value(0.0);
for (; Lt(v_I, v_Count); PostAdd(v_I, 1.0)) {
{
Value v_B = GetIndex(v_Bodies, v_I);
Value v_Za = GetIndex(v_Joints, v_I);
Value v_Zb = GetIndex(v_Joints, Add(v_I, Value(1.0)));
if ((SEq(v_Za, Value(0.0)) && SEq(v_Zb, Value(0.0)))) {
{
CallMethod(v_Out, K_push, {Null()});
continue;
}
}
Value v_Limit = Mul(Get(v_B, K_Length), Value(0.62));
Value v_Cross = Math_max({Neg(v_Limit), Math_min({v_Limit, Sub(v_Za, v_Zb)})});
Value v_Yaw = Neg(Math_asin({Div(v_Cross, Get(v_B, K_Length))}));
(v_Gather = Add(P2{v_Gather, Mul(P2{Mul(P2{Get(v_B, K_Length), (Sub(P2{Value(1.0), Math_cos({v_Yaw})}))}), Value(0.5)})}));
Value v_Lateral = Div((Add(v_Za, v_Zb)), Value(2.0));
Value v_Near = Math_exp({Neg((Pow((Div((Sub(v_I, v_Epicentre)), v_Spread)), Value(2.0))))});
Value v_Side = (SEq(v_Lateral, Value(0.0)) ? Value(v_Leaning) : Value(Math_sign({v_Lateral})));
Value v_Wanted = (SEq(v_Stance, S_313) ? Value((Gt(v_Near, Value(0.5)) ? Value(Value(1.5)) : Value(Value(0.6)))) : Value((SEq(v_Stance, S_312) ? Value(Add(Value(0.34), Mul(Mul(Value(0.3), v_Severity), v_Near))) : Value(Mul(Value(0.12), v_Near)))));
Value v_Roll = F_DescendRoll(Value(), {v_B, v_Ground, v_Lateral, Mul(Neg(v_Side), v_Wanted)});
if ((SEq(v_Stance, S_312) && Lt(P2{Math_abs({v_Roll}), Value(0.2)}))) {
(v_Roll = Mul(Neg(v_Side), (Add(Value(0.18), Mul(Mul(Value(0.12), v_Severity), v_Near)))));
}
Value v_Front = Get(F_SettleSection(Value(), {v_B, v_Ground, Add(Mul(v_Za, Value(0.75)), Mul(v_Zb, Value(0.25))), v_Roll}), K_Rise);
Value v_Rear = Get(F_SettleSection(Value(), {v_B, v_Ground, Add(Mul(v_Zb, Value(0.75)), Mul(v_Za, Value(0.25))), v_Roll}), K_Rise);
Value v_Pitch = Math_asin({Math_max({Neg(Value(0.3)), Math_min({Value(0.3), Div((Sub(v_Front, v_Rear)), (Mul(Get(v_B, K_Length), Value(0.6))))})})});
Value v_Vertical = Div((Add(v_Front, v_Rear)), Value(2.0));
if ((SEq(v_Stance, S_314) && SEq(v_I, Value(1.0)))) {
{
Value v_Climb = Mul(Value(1.5), v_Severity);
(v_Pitch = Add(P2{v_Pitch, Math_asin({Math_min({Value(0.3), Div(v_Climb, Get(v_B, K_Length))})})}));
(v_Vertical = Add(P2{v_Vertical, Div(v_Climb, Value(2.0))}));
}
}
CallMethod(v_Out, K_push, {MakeObject({{K_Along, v_Gather}, {K_Lateral, v_Lateral}, {K_Vertical, v_Vertical}, {K_Yaw, v_Yaw}, {K_Roll, v_Roll}, {K_Pitch, v_Pitch}, {K_Bogies, Array_from({MakeObject({{K_length, Get(v_B, K_BogieCount)}}), MakeFn([=](const Value& Self_, Args A_) mutable -> Value {
return (MakeObject({{K_Shed, CallMethod(v_S, K_Chance, {Add(Value(0.12), Mul(Mul(Value(0.4), v_Severity), v_Near))})}, {K_Yaw, Mul(P2{CallMethod(v_S, K_Range, {Neg(Value(0.16)), Value(0.16)}), (Add(Value(1.0), v_Severity))})}, {K_Lateral, Mul(P2{Mul(P2{CallMethod(v_S, K_Range, {Neg(Value(1.0)), Value(1.0)}), Value(1.6)}), v_Severity})}, {K_Along, Mul(P2{CallMethod(v_S, K_Range, {Neg(Value(1.4)), Value(1.4)}), v_Severity})}, {K_Roll, ((SEq(v_Stance, S_313) && Truthy(CallMethod(v_S, K_Chance, {Value(0.4)}))) ? Value(CallMethod(v_S, K_Range, {Neg(Value(1.2)), Value(1.2)})) : Value(CallMethod(v_S, K_Range, {Neg(Value(0.1)), Value(0.1)})))}}));
return Value();
})})}})});
}
}
}
return v_Out;
return Value();
}

static Value F_Hose(const Value& This, Args A_)
{
Value v_A = A_[0];
Value v_X = A_[1];
Value v_Y = A_[2];
Value v_Z = A_[3];
Value v_Reach = A_[4];
Value v_Drop = A_[5];
Set(v_A, K_Finish, Get(g_Finishes, K_Rubber));
CallMethod(v_A, K_Tube, {F_RoundedPath(Value(), {MakeArray({MakeArray({v_X, v_Y, v_Z}), MakeArray({Add(v_X, Value(0.1)), Sub(v_Y, Value(0.05)), v_Z}), MakeArray({Add(v_X, Mul(v_Reach, Value(0.55))), Sub(v_Y, v_Drop), v_Z}), MakeArray({Add(v_X, v_Reach), Sub(v_Y, Mul(v_Drop, Value(0.9))), v_Z})}), Value(0.18), Value(6.0)}), Value(0.021), Value(9.0)});
Set(v_A, K_Finish, Get(g_Finishes, K_CastSteel));
CallMethod(v_A, K_Box, {Add(v_X, v_Reach), Sub(v_Y, Mul(v_Drop, Value(0.9))), v_Z, Value(0.09), Value(0.07), Value(0.05)});
CallMethod(v_A, K_Cylinder, {MakeArray({Sub(v_X, Value(0.05)), v_Y, v_Z}), MakeArray({Add(v_X, Value(0.03)), v_Y, v_Z}), Value(0.028), Value(10.0)});
return Value();
}

static Value F_ConstructCoupling(const Value& This, Args A_)
{
Value v_Name = A_[0];
Value v_Rust = A_[1];
Value v_Soot = A_[2];
Value v_D = GetIndex(g_CouplingDefinitions, v_Name);
Value v_A = New(g_SurfaceAccumulator, Args());
Set(v_A, K_Rust, v_Rust);
Set(v_A, K_Soot, v_Soot);
CallMethod(v_D, K_Construct, {v_A, Get(v_D, K_Reach)});
return MakeObject({{K_Name, v_Name}, {K_Surface, CallMethod(v_A, K_Finalize, Args())}, {K_Reach, Get(v_D, K_Reach)}, {K_Height, Get(v_D, K_Height)}, {K_Setback, Get(v_D, K_Setback)}});
return Value();
}

static Value F_ConstructCouplingFixture(const Value& This, Args A_)
{
Value v_Name = A_[0];
Value v_A = A_[1];
Value v_EndX = A_[2];
Value v_Direction = A_[3];
Value v_D = GetIndex(g_CouplingDefinitions, v_Name);
if (Truthy(Get(v_D, K_ConstructFixed))) {
CallMethod(v_A, K_Within, {F_PlaceAt(Value(), {v_EndX, Value(0.0), Value(0.0), (Gt(v_Direction, Value(0.0)) ? Value(Value(0.0)) : Value(Value(3.141592653589793)))}), MakeFn([=](const Value& Self_, Args A_) mutable -> Value {
return CallMethod(v_D, K_ConstructFixed, {v_A});
return Value();
})});
}
return Value();
}

static Value F_ConstructGangway(const Value& This, Args A_)
{
Value v_Name = A_[0];
Value v_Width = A_[1];
Value v_FloorY = A_[2];
Value v_RoofY = A_[3];
Value v_Rust = A_[4];
Value v_Soot = A_[5];
if (SEq(v_Name, S_66)) {
return Null();
}
Value v_A = New(g_SurfaceAccumulator, Args());
Set(v_A, K_Rust, Mul(v_Rust, Value(0.4)));
Set(v_A, K_Soot, v_Soot);
Value v_Folds = (SEq(v_Name, S_169) ? Value(Value(9.0)) : Value(Value(5.0)));
Value v_Rows = Mul(v_Folds, Value(8.0));
Value v_Outline = MakeArray(Args());
Value v_HalfW = Div(v_Width, Value(2.0));
Value v_Mid = Div((Add(v_FloorY, v_RoofY)), Value(2.0));
Value v_HalfH = Div((Sub(v_RoofY, v_FloorY)), Value(2.0));
{
Value v_K = Value(0.0);
for (; Lt(v_K, Value(72.0)); PostAdd(v_K, 1.0)) {
{
Value v_T = Mul(Mul(Div(v_K, Value(72.0)), Value(3.141592653589793)), Value(2.0));
Value v_N = Div(Value(2.0), Value(7.0));
CallMethod(v_Outline, K_push, {MakeArray({Mul(P2{Mul(P2{Math_sign({Math_cos({v_T})}), Pow(P2{Math_abs({Math_cos({v_T})}), v_N})}), v_HalfW}), Add(P2{v_Mid, Mul(P2{Mul(P2{Math_sign({Math_sin({v_T})}), Pow(P2{Math_abs({Math_sin({v_T})}), v_N})}), v_HalfH})})})});
}
}
}
{
Value t389_ = Iter(MakeArray({Value(0.0), Value(0.05)}));
for (size_t t390_ = 0u; t390_ < Length(t389_); ++t390_) {
Value v_Inner = ElementAt(t389_, t390_);
{
Set(v_A, K_Finish, (Truthy(v_Inner) ? Value(Get(g_Finishes, K_InteriorPanel)) : Value(Get(g_Finishes, K_Bellows))));
Value v_Previous = Null();
{
Value v_R = Value(0.0);
for (; Le(v_R, v_Rows); PostAdd(v_R, 1.0)) {
{
Value v_T = Div(v_R, v_Rows);
Value v_Phase = Mod(Mul(v_T, v_Folds), Value(1.0));
Value v_Fold = Sub(P2{Value(1.0), Pow(P2{Math_abs({Sub(Mul(v_Phase, Value(2.0)), Value(1.0))}), Value(2.2)})});
Value v_Dip = Add(Mul(Value(0.075), (Sub(Value(1.0), v_Fold))), v_Inner);
Value v_Slope = Mul((Sub(Mul(v_Phase, Value(2.0)), Value(1.0))), ((Truthy(v_Inner) ? Value(Neg(Value(1.0))) : Value(Value(1.0)))));
Value v_Ring = CallMethod(v_Outline, K_map, {MakeFn([=](const Value& Self_, Args A_) mutable -> Value {
Value t391_ = A_[0];
Value v_Z = GetIndex(t391_, Value(0.0));
Value v_Y = GetIndex(t391_, Value(1.0));
Value v_K = A_[1];
Value v_P = GetIndex(v_Outline, Mod((Add(v_K, Value(71.0))), Value(72.0)));
Value v_Q = GetIndex(v_Outline, Mod((Add(v_K, Value(1.0))), Value(72.0)));
Value v_L = Math_hypot({Sub(GetIndex(v_Q, Value(0.0)), GetIndex(v_P, Value(0.0))), Sub(GetIndex(v_Q, Value(1.0)), GetIndex(v_P, Value(1.0)))});
Value v_Nz = Div((Sub(GetIndex(v_Q, Value(1.0)), GetIndex(v_P, Value(1.0)))), v_L);
Value v_Ny = Div(Neg((Sub(GetIndex(v_Q, Value(0.0)), GetIndex(v_P, Value(0.0))))), v_L);
Value v_S = (Truthy(v_Inner) ? Value(Neg(Value(1.0))) : Value(Value(1.0)));
return CallMethod(v_A, K_PlacedVertex, {Mul(v_T, Value(0.8)), Sub(v_Y, Mul(v_Ny, v_Dip)), Sub(v_Z, Mul(v_Nz, v_Dip)), Mul(v_Slope, Value(0.9)), Mul(v_Ny, v_S), Mul(v_Nz, v_S), v_T, Sub(v_Y, Mul(v_Ny, v_Dip)), Sub(v_Z, Mul(v_Nz, v_Dip))});
return Value();
})});
if (Truthy(v_Previous)) {
{
Value v_K = Value(0.0);
for (; Lt(v_K, Value(72.0)); PostAdd(v_K, 1.0)) {
CallMethod(v_A, K_Quad, {GetIndex(v_Previous, v_K), GetIndex(v_Previous, Mod((Add(v_K, Value(1.0))), Value(72.0))), GetIndex(v_Ring, Mod((Add(v_K, Value(1.0))), Value(72.0))), GetIndex(v_Ring, v_K)});
}
}
}
(v_Previous = v_Ring);
}
}
}
}
}
}
return CallMethod(v_A, K_Finalize, Args());
return Value();
}

static Value F_ApertureDistance(const Value& This, Args A_)
{
Value v_A = A_[0];
Value v_U = A_[1];
Value v_V = A_[2];
Value v_Dv = Sub(v_V, Get(v_A, K_V));
Value v_Du = Sub(Sub(v_U, Get(v_A, K_U)), Mul((([&]() -> Value { Value l_ = Get(v_A, K_Skew); if (!IsNullish(l_)) return l_; return Value(0.0); }())), v_Dv));
if (Truthy(Get(v_A, K_Taper))) {
(v_Du = Div(P2{v_Du, Math_max({Value(0.3), Sub(Value(1.0), Mul(Get(v_A, K_Taper), (Div(v_Dv, Get(v_A, K_HalfV)))))})}));
}
Value v_Crown = ((Truthy(Get(v_A, K_Arch)) && Gt(v_Dv, Value(0.0))) ? Value(Mul(P2{Get(v_A, K_Arch), Math_max({Value(0.0), Sub(Value(1.0), Pow((Div(v_Du, Get(v_A, K_HalfU))), Value(2.0)))})})) : Value(Value(0.0)));
Value v_Qx = Add(P2{Sub(P2{Math_abs({v_Du}), Get(v_A, K_HalfU)}), Get(v_A, K_Radius)});
Value v_Qy = Add(P2{Sub(P2{Sub(P2{Math_abs({v_Dv}), Get(v_A, K_HalfV)}), v_Crown}), Get(v_A, K_Radius)});
return Sub(P2{Add(P2{Math_min({Math_max({v_Qx, v_Qy}), Value(0.0)}), Math_hypot({Math_max({v_Qx, Value(0.0)}), Math_max({v_Qy, Value(0.0)})})}), Get(v_A, K_Radius)});
return Value();
}

static Value F_ReliefHeight(const Value& This, Args A_)
{
Value v_R = A_[0];
Value v_Reading = A_[1];
Value v_Phase = Mod((Add(Mod(Div((Sub(v_Reading, Get(v_R, K_From))), Get(v_R, K_Pitch)), Value(1.0)), Value(1.0))), Value(1.0));
if (SEq(Get(v_R, K_Direction), S_153)) {
return Mul(P2{Get(v_R, K_Depth), Math_sin({Mul(Value(3.141592653589793), v_Phase)})});
}
if (Lt(v_Phase, Value(0.34))) {
return Value(0.0);
}
if (Lt(v_Phase, Value(0.5))) {
return Div(Mul(Get(v_R, K_Depth), (Sub(v_Phase, Value(0.34)))), Value(0.16));
}
if (Lt(v_Phase, Value(0.84))) {
return Get(v_R, K_Depth);
}
return Div(Mul(Get(v_R, K_Depth), (Sub(Value(1.0), v_Phase))), Value(0.16));
return Value();
}

static Value F_CollectLines(const Value& This, Args A_)
{
Value v_Lines = A_[0];
Value v_Low = A_[1];
Value v_High = A_[2];
Value v_SpacingAt = A_[3];
Value v_Sorted = CallMethod(MethodCall{MakeArray(SpreadList({{v_Low, false}, {v_High, false}, {CallMethod(v_Lines, K_filter, {MakeFn([=](const Value& Self_, Args A_) mutable -> Value {
Value v_L = A_[0];
return ([&]() -> Value { Value l_ = Value(Gt(v_L, Add(v_Low, Value(0.0001)))); if (!Truthy(l_)) return l_; return Value(Lt(v_L, Sub(v_High, Value(0.0001)))); }());
return Value();
})}), true}})), K_sort, {MakeFn([=](const Value& Self_, Args A_) mutable -> Value {
Value v_A = A_[0];
Value v_B = A_[1];
return Sub(v_A, v_B);
return Value();
})}});
Value v_Unique = MakeArray(Args());
{
Value t392_ = Iter(v_Sorted);
for (size_t t393_ = 0u; t393_ < Length(t392_); ++t393_) {
Value v_L = ElementAt(t392_, t393_);
if ((!Truthy(Get(v_Unique, K_length)) || Gt(Sub(v_L, GetIndex(v_Unique, Sub(Get(v_Unique, K_length), Value(1.0)))), Value(0.0009)))) {
CallMethod(v_Unique, K_push, {v_L});
}
}
}
Value v_Out = MakeArray(Args());
{
Value v_I = Value(0.0);
for (; Lt(v_I, Sub(Get(v_Unique, K_length), Value(1.0))); PostAdd(v_I, 1.0)) {
{
CallMethod(v_Out, K_push, {GetIndex(v_Unique, v_I)});
Value v_Gap = Sub(GetIndex(v_Unique, Add(v_I, Value(1.0))), GetIndex(v_Unique, v_I));
Value v_Count = Math_ceil({Div(P2{v_Gap, Call(v_SpacingAt, Value(), {Add(GetIndex(v_Unique, v_I), Div(v_Gap, Value(2.0)))})})});
{
Value v_K = Value(1.0);
for (; Lt(v_K, v_Count); PostAdd(v_K, 1.0)) {
CallMethod(v_Out, K_push, {Add(GetIndex(v_Unique, v_I), Div(Mul(v_Gap, v_K), v_Count))});
}
}
}
}
}
CallMethod(v_Out, K_push, {GetIndex(v_Unique, Sub(Get(v_Unique, K_length), Value(1.0)))});
return v_Out;
return Value();
}

static Value F_EdgeLines(const Value& This, Args A_)
{
Value v_Centre = A_[0];
Value v_Half = A_[1];
Value v_Radius = A_[2];
Value v_Out = MakeArray({v_Centre});
{
Value t394_ = Iter(MakeArray({Neg(Value(1.0)), Value(1.0)}));
for (size_t t395_ = 0u; t395_ < Length(t394_); ++t395_) {
Value v_Side = ElementAt(t394_, t395_);
{
CallMethod(v_Out, K_push, {Add(v_Centre, Mul(v_Side, (Sub(v_Half, Value(0.0012))))), Add(v_Centre, Mul(v_Side, (Add(v_Half, Value(0.0012))))), Add(v_Centre, Mul(v_Side, (Add(v_Half, Value(0.03)))))});
{
Value t396_ = Iter((Lt(v_Radius, Value(0.045)) ? Value(MakeArray({Value(0.5), Value(1.05)})) : Value(MakeArray({Value(0.12), Value(0.3), Value(0.55), Value(0.8), Value(1.05)}))));
for (size_t t397_ = 0u; t397_ < Length(t396_); ++t397_) {
Value v_F = ElementAt(t396_, t397_);
CallMethod(v_Out, K_push, {Add(v_Centre, Mul(v_Side, (Sub(v_Half, Mul(v_Radius, v_F)))))});
}
}
}
}
}
return v_Out;
return Value();
}

static Value F_ConstructHull(const Value& This, Args A_)
{
Value v_Spec = A_[0];
Value v_Solid = A_[1];
Value v_Glass = A_[2];
Value v_Bake = A_[3];
Value v_Stream = A_[4];
Value v_Section = F_ConstructSection(Value(), {Get(v_Spec, K_Section)});
Value v_S = Get(v_Spec, K_Section);
Value v_Height = Sub(Get(v_S, K_RoofY), Get(v_S, K_FloorY));
Value v_HalfWidth = Div(Get(v_S, K_Width), Value(2.0));
Value v_FrontX = Add(Get(v_Spec, K_CentreX), Div(Get(v_Spec, K_Length), Value(2.0)));
Value v_RearX = Sub(Get(v_Spec, K_CentreX), Div(Get(v_Spec, K_Length), Value(2.0)));
Value v_TotalArc = GetIndex(Get(v_Section, K_Arc), Sub(Get(Get(v_Section, K_Arc), K_length), Value(1.0)));
Value v_Struck = ((Truthy(v_Bake) && Gt(Get(Get(v_Bake, K_Loads), K_length), Value(0.0))) ? Value(v_Bake) : Value(Null()));
Value v_Fine = Value(0.05);
Value v_Reading = NewTyped(TypedKind::Float64, {Value(5.0)});
{
Value t398_ = Iter(Get(v_Spec, K_Apertures));
for (size_t t399_ = 0u; t399_ < Length(t398_); ++t399_) {
Value v_A = ElementAt(t398_, t399_);
{
{
Value t400_ = Iter(MakeArray(SpreadList({{v_A, false}, {([&]() -> Value { Value l_ = Get(v_A, K_Nested); if (!IsNullish(l_)) return l_; return MakeArray(Args()); }()), true}})));
for (size_t t401_ = 0u; t401_ < Length(t400_); ++t401_) {
Value v_Entry = ElementAt(t400_, t401_);
{
Value v_Load = (Truthy(CallMethod(v_Stream, K_Chance, {Get(v_Spec, K_GlassLoss)})) ? Value(CallMethod(v_Stream, K_Range, {Value(0.12), Value(0.5)})) : Value(Value(0.0)));
if (Truthy(v_Struck)) {
{
{
Value t402_ = Iter(MakeArray({MakeArray({Value(0.0), Value(0.0)}), MakeArray({Neg(Value(0.8)), Neg(Value(0.8))}), MakeArray({Value(0.8), Neg(Value(0.8))}), MakeArray({Value(0.8), Value(0.8)}), MakeArray({Neg(Value(0.8)), Value(0.8)})}));
for (size_t t403_ = 0u; t403_ < Length(t402_); ++t403_) {
Value t404_ = ElementAt(t402_, t403_);
Value v_Ou = GetIndex(t404_, Value(0.0));
Value v_Ov = GetIndex(t404_, Value(1.0));
{
Value v_U = Add(Get(v_Entry, K_U), Mul(v_Ou, Get(v_Entry, K_HalfU)));
Value v_V = Add(Get(v_Entry, K_V), Mul(v_Ov, Get(v_Entry, K_HalfV)));
Value v_Side = (SEq(Get(v_Entry, K_Plane), S_37) ? Value(Neg(Value(1.0))) : Value(Value(1.0)));
if ((SEq(Get(v_Entry, K_Plane), S_36) || SEq(Get(v_Entry, K_Plane), S_37))) {
CallMethod(v_Struck, K_Displace, {v_U, v_V, Mul(v_Side, v_HalfWidth), v_Reading, Value(false)});
} else {
if (SEq(Get(v_Entry, K_Plane), S_68)) {
CallMethod(v_Struck, K_Displace, {v_U, Get(v_S, K_RoofY), v_V, v_Reading, Value(false)});
} else {
CallMethod(v_Struck, K_Displace, {(SEq(Get(v_Entry, K_Plane), S_41) ? Value(Add(v_FrontX, Get(Get(v_Spec, K_Front), K_Reach))) : Value(Sub(v_RearX, Get(Get(v_Spec, K_Rear), K_Reach)))), v_V, v_U, v_Reading, Value(false)});
}
}
(v_Load = Math_max({v_Load, Add(Mul(GetIndex(v_Reading, Value(3.0)), Value(1.6)), Mul(GetIndex(v_Reading, Value(4.0)), Value(0.5)))}));
}
}
}
}
}
Set(v_Entry, K_Breakage, (Gt(v_Load, Value(0.26)) ? Value(S_325) : Value((Gt(v_Load, Value(0.09)) ? Value(S_326) : Value(S_327)))));
}
}
}
}
}
}
Value v_LongLines = MakeArray(Args());
Value v_ArcLines = MakeArray(SpreadList({{Get(v_Section, K_Arc), true}}));
{
Value t405_ = Iter(CallMethod(Get(v_Spec, K_Apertures), K_flatMap, {MakeFn([=](const Value& Self_, Args A_) mutable -> Value {
Value v_Entry = A_[0];
return MakeArray(SpreadList({{v_Entry, false}, {([&]() -> Value { Value l_ = Get(v_Entry, K_Nested); if (!IsNullish(l_)) return l_; return MakeArray(Args()); }()), true}}));
return Value();
})}));
for (size_t t406_ = 0u; t406_ < Length(t405_); ++t406_) {
Value v_A = ElementAt(t405_, t406_);
{
if ((SEq(Get(v_A, K_Plane), S_36) || SEq(Get(v_A, K_Plane), S_37))) {
{
CallMethod(v_LongLines, K_push, SpreadList({{F_EdgeLines(Value(), {Get(v_A, K_U), Get(v_A, K_HalfU), Get(v_A, K_Radius)}), true}}));
{
Value t407_ = Iter(F_EdgeLines(Value(), {Get(v_A, K_V), Get(v_A, K_HalfV), Get(v_A, K_Radius)}));
for (size_t t408_ = 0u; t408_ < Length(t407_); ++t408_) {
Value v_L = ElementAt(t407_, t408_);
CallMethod(v_ArcLines, K_push, {F_ArcAtHeight(Value(), {v_Section, v_L})});
}
}
if (Truthy(Get(v_A, K_Arch))) {
{
Value v_K = Value(1.0);
for (; Le(v_K, Value(6.0)); PostAdd(v_K, 1.0)) {
CallMethod(v_ArcLines, K_push, {F_ArcAtHeight(Value(), {v_Section, Add(Add(Get(v_A, K_V), Get(v_A, K_HalfV)), Div(Mul(Get(v_A, K_Arch), v_K), Value(6.0)))})});
}
}
}
}
} else {
if (SEq(Get(v_A, K_Plane), S_68)) {
{
CallMethod(v_LongLines, K_push, SpreadList({{F_EdgeLines(Value(), {Get(v_A, K_U), Get(v_A, K_HalfU), Get(v_A, K_Radius)}), true}}));
{
Value t409_ = Iter(F_EdgeLines(Value(), {Get(v_A, K_V), Get(v_A, K_HalfV), Get(v_A, K_Radius)}));
for (size_t t410_ = 0u; t410_ < Length(t409_); ++t410_) {
Value v_L = ElementAt(t409_, t410_);
CallMethod(v_ArcLines, K_push, {F_ArcAtRoofWidth(Value(), {v_Section, Math_abs({v_L})})});
}
}
}
}
}
}
}
}
{
Value t411_ = Iter(Get(v_Spec, K_Reliefs));
for (size_t t412_ = 0u; t412_ < Length(t411_); ++t412_) {
Value v_R = ElementAt(t411_, t412_);
{
if (SEq(Get(v_R, K_Direction), S_153)) {
{
Value v_Y = Get(v_R, K_From);
for (; Lt(v_Y, Get(v_R, K_To)); (v_Y = Add(P2{v_Y, Div(Get(v_R, K_Pitch), Value(4.0))}))) {
CallMethod(v_ArcLines, K_push, {F_ArcAtHeight(Value(), {v_Section, v_Y})});
}
}
} else {
{
Value v_X = Get(v_R, K_From);
for (; Lt(v_X, Get(v_R, K_To)); (v_X = Add(P2{v_X, Get(v_R, K_Pitch)}))) {
CallMethod(v_LongLines, K_push, {v_X, Add(v_X, Mul(Get(v_R, K_Pitch), Value(0.34))), Add(v_X, Mul(Get(v_R, K_Pitch), Value(0.5))), Add(v_X, Mul(Get(v_R, K_Pitch), Value(0.84)))});
}
}
}
}
}
}
Value v_LongRows = F_CollectLines(Value(), {v_LongLines, v_RearX, v_FrontX, MakeFn([=](const Value& Self_, Args A_) mutable -> Value {
Value v_X = A_[0];
return (Truthy(CallMethodQ(v_Struck, K_QueryStruck, {v_X})) ? Value(v_Fine) : Value(Value(0.42)));
return Value();
})});
Value v_NearStruck = Value(!SEq(v_Struck, Null()));
Value v_ArcRows = F_CollectLines(Value(), {v_ArcLines, Value(0.0), v_TotalArc, MakeFn([=](const Value& Self_, Args A_) mutable -> Value {
Value v_A = A_[0];
return (Lt(v_A, Get(v_Section, K_FloorEnd)) ? Value(Value(0.3)) : Value((Truthy(v_NearStruck) ? Value(v_Fine) : Value(Value(0.16)))));
return Value();
})});
Value v_ConstructRow = MakeFn([=](const Value& Self_, Args A_) mutable -> Value {
Value v_X = A_[0];
Value v_Direction = A_[1];
Value v_Row = A_[2];
return (([&]() -> Value { Value o_ = NewObject(); Set(o_, K_X, v_X); Set(o_, K_Direction, v_Direction); Assign(o_, v_Row); return o_; }()));
return Value();
});
Value v_Parallel = MakeObject({{K_Push, Value(0.0)}, {K_Top, Value(1.0)}, {K_Bottom, Value(0.0)}, {K_Width, Value(1.0)}, {K_Round, Value(0.0)}});
Value v_FrontRows = F_ConstructEndRows(Value(), {Get(v_Spec, K_Front), v_HalfWidth, v_Height, (Truthy(CallMethodQ(v_Struck, K_QueryStruck, {v_FrontX})) ? Value(v_Fine) : Value(Value(0.062)))});
Value v_RearRows = F_ConstructEndRows(Value(), {Get(v_Spec, K_Rear), v_HalfWidth, v_Height, (Truthy(CallMethodQ(v_Struck, K_QueryStruck, {v_RearX})) ? Value(v_Fine) : Value(Value(0.062)))});
Value v_Rows = MakeArray(SpreadList({{CallMethod(MethodCall{CallMethod(v_RearRows, K_map, {MakeFn([=](const Value& Self_, Args A_) mutable -> Value {
Value v_Row = A_[0];
return Call(v_ConstructRow, Value(), {Sub(v_RearX, Mul(Get(v_Row, K_Push), Get(Get(v_Spec, K_Rear), K_Reach))), Neg(Value(1.0)), v_Row});
return Value();
})}), K_reverse, Args()}), true}, {CallMethod(v_LongRows, K_map, {MakeFn([=](const Value& Self_, Args A_) mutable -> Value {
Value v_X = A_[0];
return Call(v_ConstructRow, Value(), {v_X, Value(0.0), v_Parallel});
return Value();
})}), true}, {CallMethod(v_FrontRows, K_map, {MakeFn([=](const Value& Self_, Args A_) mutable -> Value {
Value v_Row = A_[0];
return Call(v_ConstructRow, Value(), {Add(v_FrontX, Mul(Get(v_Row, K_Push), Get(Get(v_Spec, K_Front), K_Reach))), Value(1.0), v_Row});
return Value();
})}), true}}));
Value v_Columns = MakeArray(SpreadList({{CallMethod(v_ArcRows, K_map, {MakeFn([=](const Value& Self_, Args A_) mutable -> Value {
Value v_Arc = A_[0];
return (MakeObject({{K_Arc, v_Arc}, {K_Side, Value(1.0)}}));
return Value();
})}), true}, {CallMethod(MethodCall{CallMethod(MethodCall{CallMethod(v_ArcRows, K_slice, {Value(1.0), Neg(Value(1.0))}), K_reverse, Args()}), K_map, {MakeFn([=](const Value& Self_, Args A_) mutable -> Value {
Value v_Arc = A_[0];
return (MakeObject({{K_Arc, v_Arc}, {K_Side, Neg(Value(1.0))}}));
return Value();
})}}), true}}));
Value v_RowCount = Get(v_Rows, K_length);
Value v_ColumnCount = Get(v_Columns, K_length);
Value v_Total = Mul(v_RowCount, v_ColumnCount);
Value v_Rest = NewTyped(TypedKind::Float32, {Mul(v_Total, Value(3.0))});
Value v_P = NewTyped(TypedKind::Float32, {Mul(v_Total, Value(3.0))});
Value v_N = NewTyped(TypedKind::Float32, {Mul(v_Total, Value(3.0))});
Value v_Hole = CallMethod(MethodCall{NewTyped(TypedKind::Float32, {v_Total}), K_fill, {Value(1.0)}});
Value v_Owner = CallMethod(MethodCall{NewTyped(TypedKind::Int16, {v_Total}), K_fill, {Neg(Value(1.0))}});
Value v_Inner = CallMethod(MethodCall{NewTyped(TypedKind::Float32, {v_Total}), K_fill, {Value(1.0)}});
Value v_Strain = NewTyped(TypedKind::Float32, {v_Total});
Value v_Rupture = NewTyped(TypedKind::Float32, {v_Total});
Value v_Sampled = CallMethod(v_Columns, K_map, {MakeFn([=](const Value& Self_, Args A_) mutable -> Value {
Value v_C = A_[0];
Value t413_ = F_SampleSection(Value(), {v_Section, Get(v_C, K_Arc)});
Value v_Z = GetIndex(t413_, Value(0.0));
Value v_Y = GetIndex(t413_, Value(1.0));
Value t414_ = F_SampleSection(Value(), {v_Section, Math_max({Value(0.0), Sub(Get(v_C, K_Arc), Value(0.01))})});
Value v_Z0 = GetIndex(t414_, Value(0.0));
Value v_Y0 = GetIndex(t414_, Value(1.0));
Value t415_ = F_SampleSection(Value(), {v_Section, Math_min({v_TotalArc, Add(Get(v_C, K_Arc), Value(0.01))})});
Value v_Z1 = GetIndex(t415_, Value(0.0));
Value v_Y1 = GetIndex(t415_, Value(1.0));
Value v_L = ([&]() -> Value { Value l_ = Math_hypot({Sub(v_Z1, v_Z0), Sub(v_Y1, v_Y0)}); if (Truthy(l_)) return l_; return Value(1.0); }());
return MakeObject({{K_Z, Mul(v_Z, Get(v_C, K_Side))}, {K_Y, v_Y}, {K_Nz, Mul(Div((Sub(v_Y1, v_Y0)), v_L), Get(v_C, K_Side))}, {K_Ny, Div(Neg((Sub(v_Z1, v_Z0))), v_L)}});
return Value();
})});
Value v_Belt = Value(0.42);
{
Value v_I = Value(0.0);
for (; Lt(v_I, v_RowCount); PostAdd(v_I, 1.0)) {
{
Value v_Row = GetIndex(v_Rows, v_I);
Value v_End = (Gt(Get(v_Row, K_Direction), Value(0.0)) ? Value(Get(v_Spec, K_Front)) : Value(Get(v_Spec, K_Rear)));
Value v_Yb = Add(Get(v_S, K_FloorY), Mul(Get(v_Row, K_Bottom), v_Height));
Value v_Yt = Add(Get(v_S, K_FloorY), Mul(Get(v_Row, K_Top), v_Height));
{
Value v_J = Value(0.0);
for (; Lt(v_J, v_ColumnCount); PostAdd(v_J, 1.0)) {
{
Value v_Entry = GetIndex(v_Sampled, v_J);
Value v_K = Add(Mul(v_I, v_ColumnCount), v_J);
Value v_A = Div(Get(v_Entry, K_Z), v_HalfWidth);
Value v_B = Div((Sub(Get(v_Entry, K_Y), Get(v_S, K_FloorY))), v_Height);
if (Gt(Get(v_Row, K_Round), Value(0.0))) {
{
Value v_C = Sub(Mul(Value(2.0), v_B), Value(1.0));
Value v_M = ([&]() -> Value { Value l_ = Math_hypot({v_A, v_C}); if (Truthy(l_)) return l_; return Value(1.0); }());
(v_A = Add(P2{v_A, Mul((Sub(Div(v_A, v_M), v_A)), Get(v_Row, K_Round))}));
(v_B = Div((Add(Add(v_C, Mul((Sub(Div(v_C, v_M), v_C)), Get(v_Row, K_Round))), Value(1.0))), Value(2.0)));
}
}
Box v_X = NewBox(Get(v_Row, K_X));
if (!SEq(Get(v_Row, K_Direction), Value(0.0))) {
{
Value v_Level = Add(Get(v_Row, K_Bottom), Mul(v_B, (Sub(Get(v_Row, K_Top), Get(v_Row, K_Bottom)))));
Value v_Upper = Math_max({Value(0.0), Div((Sub(v_Level, v_Belt)), (Sub(Value(1.0), v_Belt)))});
Value v_Lower = Math_max({Value(0.0), Sub(Value(1.0), Div(v_Level, v_Belt))});
((*v_X) = Sub(P2{(*v_X), Mul(Mul(Get(v_Row, K_Direction), Get(v_Row, K_Push)), (Add(Mul((([&]() -> Value { Value l_ = Get(v_End, K_Rake); if (!IsNullish(l_)) return l_; return Value(0.0); }())), Pow(v_Upper, Value(1.15))), Mul((([&]() -> Value { Value l_ = Get(v_End, K_Chin); if (!IsNullish(l_)) return l_; return Value(0.0); }())), Pow(v_Lower, Value(1.6))))))}));
}
}
Box v_Y = NewBox(Add(v_Yb, Mul(v_B, (Sub(v_Yt, v_Yb)))));
Box v_Z = NewBox(Mul(Mul(v_A, v_HalfWidth), Get(v_Row, K_Width)));
if (SEq(Get(v_Row, K_Direction), Value(0.0))) {
{
{
Value t416_ = Iter(Get(v_Spec, K_Reliefs));
for (size_t t417_ = 0u; t417_ < Length(t416_); ++t417_) {
Value v_R = ElementAt(t416_, t417_);
{
Value v_Within = (SEq(Get(v_R, K_Direction), S_153) ? Value(([&]() -> Value { Value l_ = ([&]() -> Value { Value l_ = Value(Gt((*v_Y), Get(v_R, K_From))); if (!Truthy(l_)) return l_; return Value(Lt((*v_Y), Get(v_R, K_To))); }()); if (!Truthy(l_)) return l_; return Value(Le(Get(GetIndex(v_Columns, v_J), K_Arc), Get(v_Section, K_SideEnd))); }())) : Value(([&]() -> Value { Value l_ = ([&]() -> Value { Value l_ = ([&]() -> Value { Value l_ = ([&]() -> Value { Value l_ = Value(Gt((*v_X), Get(v_R, K_From))); if (!Truthy(l_)) return l_; return Value(Lt((*v_X), Get(v_R, K_To))); }()); if (!Truthy(l_)) return l_; return Value(Gt((*v_Y), (([&]() -> Value { Value l_ = Get(v_R, K_FloorY); if (!IsNullish(l_)) return l_; return Neg(Value(9.0)); }())))); }()); if (!Truthy(l_)) return l_; return Value(Lt((*v_Y), (([&]() -> Value { Value l_ = Get(v_R, K_RoofY); if (!IsNullish(l_)) return l_; return Value(99.0); }())))); }()); if (!Truthy(l_)) return l_; return Value(Gt(Get(GetIndex(v_Columns, v_J), K_Arc), Get(v_Section, K_FloorEnd))); }())));
if (!Truthy(v_Within)) {
continue;
}
Value v_Rise = F_ReliefHeight(Value(), {v_R, (SEq(Get(v_R, K_Direction), S_153) ? Value((*v_Y)) : Value((*v_X)))});
((*v_Z) = Add(P2{(*v_Z), Mul(Get(v_Entry, K_Nz), v_Rise)}));
((*v_Y) = Add(P2{(*v_Y), Mul(Get(v_Entry, K_Ny), v_Rise)}));
}
}
}
}
}
SetIndex(P3{v_Rest, Mul(v_K, Value(3.0)), (*v_X)});
SetIndex(P3{v_Rest, Add(Mul(v_K, Value(3.0)), Value(1.0)), (*v_Y)});
SetIndex(P3{v_Rest, Add(Mul(v_K, Value(3.0)), Value(2.0)), (*v_Z)});
{
Value v_Q = Value(0.0);
for (; Lt(v_Q, Get(Get(v_Spec, K_Apertures), K_length)); PostAdd(v_Q, 1.0)) {
{
Value v_Opening2 = GetIndex(Get(v_Spec, K_Apertures), v_Q);
Value v_U = (*v_X);
Value v_V = (*v_Y);
if ((SEq(Get(v_Opening2, K_Plane), S_36) || SEq(Get(v_Opening2, K_Plane), S_37))) {
{
if ((Le(Mul((*v_Z), ((SEq(Get(v_Opening2, K_Plane), S_36) ? Value(Value(1.0)) : Value(Neg(Value(1.0)))))), Value(0.05)) || Gt(P2{Math_abs({Sub((*v_X), Get(v_Opening2, K_U))}), Add(Get(v_Opening2, K_HalfU), Value(0.5))}))) {
continue;
}
}
} else {
if (SEq(Get(v_Opening2, K_Plane), S_68)) {
{
if ((Lt(Get(GetIndex(v_Columns, v_J), K_Arc), Get(v_Section, K_SideEnd)) || Gt(P2{Math_abs({Sub((*v_X), Get(v_Opening2, K_U))}), Add(Get(v_Opening2, K_HalfU), Value(0.3))}))) {
continue;
}
(v_V = (*v_Z));
}
} else {
{
if ((!SEq(Get(v_Row, K_Direction), ((SEq(Get(v_Opening2, K_Plane), S_41) ? Value(Value(1.0)) : Value(Neg(Value(1.0)))))) || Lt(Get(v_Row, K_Push), Value(0.03)))) {
continue;
}
(v_U = (*v_Z));
}
}
}
Value v_Distance = F_ApertureDistance(Value(), {v_Opening2, v_U, v_V});
if (Lt(v_Distance, GetIndex(v_Hole, v_K))) {
{
SetIndex(P3{v_Hole, v_K, v_Distance});
SetIndex(P3{v_Owner, v_K, v_Q});
SetIndex(P3{v_Inner, v_K, Value(1.0)});
{
Value t418_ = Iter(([&]() -> Value { Value l_ = Get(v_Opening2, K_Nested); if (!IsNullish(l_)) return l_; return MakeArray(Args()); }()));
for (size_t t419_ = 0u; t419_ < Length(t418_); ++t419_) {
Value v_Nested = ElementAt(t418_, t419_);
SetIndex(P3{v_Inner, v_K, Math_min({GetIndex(v_Inner, v_K), F_ApertureDistance(Value(), {v_Nested, v_U, v_V})})});
}
}
}
}
}
}
}
if (Truthy(v_Struck)) {
{
CallMethod(v_Struck, K_Displace, {(*v_X), (*v_Y), (*v_Z), v_Reading, Value(true)});
SetIndex(P3{v_Strain, v_K, GetIndex(v_Reading, Value(3.0))});
SetIndex(P3{v_Rupture, v_K, (Gt(GetIndex(v_Reading, Value(4.0)), Value(0.35)) ? Value(Add(P2{GetIndex(v_Reading, Value(4.0)), F_RuptureRaggedness(Value(), {(*v_X), (*v_Y), (*v_Z)})})) : Value(GetIndex(v_Reading, Value(4.0))))});
Value v_Curl = Mul(P2{Mul(P2{Pow(P2{Math_max({Value(0.0), Math_min({Value(1.0), Div((Sub(GetIndex(v_Reading, Value(4.0)), Value(0.5))), Value(0.6))})}), Value(2.0)}), (Sub(P2{F_SmoothNoise3(Value(), {Mul((*v_X), Value(2.6)), Mul((*v_Y), Value(2.6)), Mul((*v_Z), Value(2.6))}), Value(0.38)}))}), Value(0.24)});
Value v_Ridge = MakeFn([=](const Value& Self_, Args A_) mutable -> Value {
Value v_Scale = A_[0];
return Sub(P2{Value(1.0), Math_abs({Sub(P2{Mul(P2{F_SmoothNoise3(Value(), {Add(Mul((*v_X), v_Scale), Value(3.0)), Mul(Mul((*v_Y), v_Scale), Value(1.25)), Mul((*v_Z), v_Scale)}), Value(2.0)}), Value(1.0)})})});
return Value();
});
Value v_Buckle = Mul(P2{Math_min({Value(1.0), Mul(GetIndex(v_Reading, Value(3.0)), Value(2.4))}), (Add(P2{Mul(P2{(Sub(P2{Pow(P2{Call(v_Ridge, Value(), {Value(1.9)}), Value(2.0)}), Value(0.35)})), Value(0.05)}), Mul(P2{(Sub(P2{Pow(P2{Call(v_Ridge, Value(), {Value(4.6)}), Value(3.0)}), Value(0.2)})), Value(0.022)})}))});
SetIndex(P3{v_P, Mul(v_K, Value(3.0)), Add(Add((*v_X), GetIndex(v_Reading, Value(0.0))), Mul(Mul(Get(v_Row, K_Direction), v_Buckle), Value(0.7)))});
SetIndex(P3{v_P, Add(Mul(v_K, Value(3.0)), Value(1.0)), Add(Add((*v_Y), GetIndex(v_Reading, Value(1.0))), Mul(Get(v_Entry, K_Ny), (Add(v_Curl, v_Buckle))))});
SetIndex(P3{v_P, Add(Mul(v_K, Value(3.0)), Value(2.0)), Add(Add((*v_Z), GetIndex(v_Reading, Value(2.0))), Mul(Get(v_Entry, K_Nz), (Add(v_Curl, v_Buckle))))});
}
} else {
{
SetIndex(P3{v_P, Mul(v_K, Value(3.0)), (*v_X)});
SetIndex(P3{v_P, Add(Mul(v_K, Value(3.0)), Value(1.0)), (*v_Y)});
SetIndex(P3{v_P, Add(Mul(v_K, Value(3.0)), Value(2.0)), (*v_Z)});
}
}
}
}
}
}
}
}
Value v_Bisector = MakeFn([=](const Value& Self_, Args A_) mutable -> Value {
Value v_A = A_[0];
Value v_B = A_[1];
Value v_C = A_[2];
Value v_Out = A_[3];
SetIndex(P3{v_Out, Value(0.0), SetIndex(P3{v_Out, Value(1.0), SetIndex(P3{v_Out, Value(2.0), Value(0.0)})})});
{
Value t420_ = Iter(MakeArray({MakeArray({v_A, v_B}), MakeArray({v_B, v_C})}));
for (size_t t421_ = 0u; t421_ < Length(t420_); ++t421_) {
Value t422_ = ElementAt(t420_, t421_);
Value v_From = GetIndex(t422_, Value(0.0));
Value v_To = GetIndex(t422_, Value(1.0));
{
Value v_Dx = Sub(GetIndex(v_P, Mul(v_To, Value(3.0))), GetIndex(v_P, Mul(v_From, Value(3.0))));
Value v_Dy = Sub(GetIndex(v_P, Add(Mul(v_To, Value(3.0)), Value(1.0))), GetIndex(v_P, Add(Mul(v_From, Value(3.0)), Value(1.0))));
Value v_Dz = Sub(GetIndex(v_P, Add(Mul(v_To, Value(3.0)), Value(2.0))), GetIndex(v_P, Add(Mul(v_From, Value(3.0)), Value(2.0))));
Value v_L = Math_hypot({v_Dx, v_Dy, v_Dz});
if (Lt(v_L, Value(1e-9))) {
continue;
}
([&]() -> Value { Value o_ = v_Out; Value i_ = Value(0.0); Value r_ = Add(P2{GetIndex(o_, i_), Div(v_Dx, v_L)}); SetIndex(o_, i_, r_); return r_; }());
([&]() -> Value { Value o_ = v_Out; Value i_ = Value(1.0); Value r_ = Add(P2{GetIndex(o_, i_), Div(v_Dy, v_L)}); SetIndex(o_, i_, r_); return r_; }());
([&]() -> Value { Value o_ = v_Out; Value i_ = Value(2.0); Value r_ = Add(P2{GetIndex(o_, i_), Div(v_Dz, v_L)}); SetIndex(o_, i_, r_); return r_; }());
}
}
}
return Value();
});
Value v_Ta = MakeArray({Value(0.0), Value(0.0), Value(0.0)});
Value v_Tb = MakeArray({Value(0.0), Value(0.0), Value(0.0)});
{
Value v_I = Value(0.0);
for (; Lt(v_I, v_RowCount); PostAdd(v_I, 1.0)) {
{
{
Value v_J = Value(0.0);
for (; Lt(v_J, v_ColumnCount); PostAdd(v_J, 1.0)) {
{
Value v_K = Add(Mul(v_I, v_ColumnCount), v_J);
Call(v_Bisector, Value(), {Add(P2{Mul(P2{Math_max({Value(0.0), Sub(v_I, Value(1.0))}), v_ColumnCount}), v_J}), v_K, Add(P2{Mul(P2{Math_min({Sub(v_RowCount, Value(1.0)), Add(v_I, Value(1.0))}), v_ColumnCount}), v_J}), v_Ta});
Call(v_Bisector, Value(), {Add(Mul(v_I, v_ColumnCount), Mod((Sub(Add(v_J, v_ColumnCount), Value(1.0))), v_ColumnCount)), v_K, Add(Mul(v_I, v_ColumnCount), Mod((Add(v_J, Value(1.0))), v_ColumnCount)), v_Tb});
Value v_Nx = Sub(Mul(GetIndex(v_Ta, Value(1.0)), GetIndex(v_Tb, Value(2.0))), Mul(GetIndex(v_Ta, Value(2.0)), GetIndex(v_Tb, Value(1.0))));
Value v_Ny = Sub(Mul(GetIndex(v_Ta, Value(2.0)), GetIndex(v_Tb, Value(0.0))), Mul(GetIndex(v_Ta, Value(0.0)), GetIndex(v_Tb, Value(2.0))));
Value v_Nz = Sub(Mul(GetIndex(v_Ta, Value(0.0)), GetIndex(v_Tb, Value(1.0))), Mul(GetIndex(v_Ta, Value(1.0)), GetIndex(v_Tb, Value(0.0))));
Value v_L = Math_hypot({v_Nx, v_Ny, v_Nz});
if (Gt(v_L, Value(1e-9))) {
{
SetIndex(P3{v_N, Mul(v_K, Value(3.0)), Div(v_Nx, v_L)});
SetIndex(P3{v_N, Add(Mul(v_K, Value(3.0)), Value(1.0)), Div(v_Ny, v_L)});
SetIndex(P3{v_N, Add(Mul(v_K, Value(3.0)), Value(2.0)), Div(v_Nz, v_L)});
}
} else {
SetIndex(P3{v_N, Mul(v_K, Value(3.0)), ([&]() -> Value { Value l_ = Get(GetIndex(v_Rows, v_I), K_Direction); if (Truthy(l_)) return l_; return Value(1.0); }())});
}
}
}
}
}
}
}
Value v_Trim = MakeFn([=](const Value& Self_, Args A_) mutable -> Value {
Value v_Clip2 = A_[0];
Value v_Offset = A_[1];
Value v_Inward = A_[2];
Value v_Target = A_[3];
Value v_FinishAt = A_[4];
Value v_Rim = A_[5];
Value v_Mark = A_[6];
Value v_Tag = A_[7];
Value v_Issued = CallMethod(MethodCall{NewTyped(TypedKind::Int32, {v_Total}), K_fill, {Neg(Value(1.0))}});
Value v_Edges = CallMethod(MethodCall{NewTyped(TypedKind::Int32, {Mul(v_Total, Value(2.0))}), K_fill, {Neg(Value(1.0))}});
Value v_Sign = (Truthy(v_Inward) ? Value(Neg(Value(1.0))) : Value(Value(1.0)));
Value v_Whole = MakeFn([=](const Value& Self_, Args A_) mutable -> Value {
Value v_K = A_[0];
if (Ge(GetIndex(v_Issued, v_K), Value(0.0))) {
return GetIndex(v_Issued, v_K);
}
Value v_D = Call(v_Offset, Value(), {v_K});
Set(P2{v_Target, Call(v_FinishAt, Value(), {v_K})}, K_Finish);
SetIndex(P3{v_Issued, v_K, CallMethod(v_Target, K_PlacedVertex, {Add(GetIndex(v_P, Mul(v_K, Value(3.0))), Mul(GetIndex(v_N, Mul(v_K, Value(3.0))), v_D)), Add(GetIndex(v_P, Add(Mul(v_K, Value(3.0)), Value(1.0))), Mul(GetIndex(v_N, Add(Mul(v_K, Value(3.0)), Value(1.0))), v_D)), Add(GetIndex(v_P, Add(Mul(v_K, Value(3.0)), Value(2.0))), Mul(GetIndex(v_N, Add(Mul(v_K, Value(3.0)), Value(2.0))), v_D)), Mul(GetIndex(v_N, Mul(v_K, Value(3.0))), v_Sign), Mul(GetIndex(v_N, Add(Mul(v_K, Value(3.0)), Value(1.0))), v_Sign), Mul(GetIndex(v_N, Add(Mul(v_K, Value(3.0)), Value(2.0))), v_Sign), GetIndex(v_Rest, Mul(v_K, Value(3.0))), GetIndex(v_Rest, Add(Mul(v_K, Value(3.0)), Value(1.0))), GetIndex(v_Rest, Add(Mul(v_K, Value(3.0)), Value(2.0))), Math_min({Value(1.0), Call(v_Tag, Value(), {v_K})}), Call(v_Mark, Value(), {v_K})})});
return GetIndex(v_Issued, v_K);
return Value();
});
Value v_Cut = MakeFn([=](const Value& Self_, Args A_) mutable -> Value {
Value v_Key = A_[0];
Value v_A = A_[1];
Value v_B = A_[2];
if (Ge(GetIndex(v_Edges, v_Key), Value(0.0))) {
return GetIndex(v_Edges, v_Key);
}
Value v_T = Div(GetIndex(v_Clip2, v_A), (Sub(GetIndex(v_Clip2, v_A), GetIndex(v_Clip2, v_B))));
Value v_Mix = MakeFn([=](const Value& Self_, Args A_) mutable -> Value {
Value v_Source = A_[0];
Value v_C = A_[1];
return Add(GetIndex(v_Source, Add(Mul(v_A, Value(3.0)), v_C)), Mul((Sub(GetIndex(v_Source, Add(Mul(v_B, Value(3.0)), v_C)), GetIndex(v_Source, Add(Mul(v_A, Value(3.0)), v_C)))), v_T));
return Value();
});
Value v_Metal2 = (Gt(GetIndex(v_Clip2, v_A), Value(0.0)) ? Value(v_A) : Value(v_B));
Value v_Void = (SEq(v_Metal2, v_A) ? Value(v_B) : Value(v_A));
Value v_D = Call(v_Offset, Value(), {v_Metal2});
Value t423_ = MakeArray({Call(v_Mix, Value(), {v_N, Value(0.0)}), Call(v_Mix, Value(), {v_N, Value(1.0)}), Call(v_Mix, Value(), {v_N, Value(2.0)})});
Value v_Nx = GetIndex(t423_, Value(0.0));
Value v_Ny = GetIndex(t423_, Value(1.0));
Value v_Nz = GetIndex(t423_, Value(2.0));
Value v_L = ([&]() -> Value { Value l_ = Math_hypot({v_Nx, v_Ny, v_Nz}); if (Truthy(l_)) return l_; return Value(1.0); }());
(v_Nx = Div(P2{v_Nx, v_L}));
(v_Ny = Div(P2{v_Ny, v_L}));
(v_Nz = Div(P2{v_Nz, v_L}));
Value v_Px = Add(P2{Call(v_Mix, Value(), {v_P, Value(0.0)}), Mul(v_Nx, v_D)});
Value v_Py = Add(P2{Call(v_Mix, Value(), {v_P, Value(1.0)}), Mul(v_Ny, v_D)});
Value v_Pz = Add(P2{Call(v_Mix, Value(), {v_P, Value(2.0)}), Mul(v_Nz, v_D)});
Set(P2{v_Target, Call(v_FinishAt, Value(), {v_Metal2})}, K_Finish);
SetIndex(P3{v_Edges, v_Key, CallMethod(v_Target, K_PlacedVertex, {v_Px, v_Py, v_Pz, Mul(v_Nx, v_Sign), Mul(v_Ny, v_Sign), Mul(v_Nz, v_Sign), Call(v_Mix, Value(), {v_Rest, Value(0.0)}), Call(v_Mix, Value(), {v_Rest, Value(1.0)}), Call(v_Mix, Value(), {v_Rest, Value(2.0)}), Math_min({Value(1.0), Call(v_Tag, Value(), {v_Metal2})}), Call(v_Mark, Value(), {v_Metal2})})});
if (Truthy(v_Rim)) {
{
Value v_Toward = MakeArray({Sub(GetIndex(v_P, Mul(v_Metal2, Value(3.0))), GetIndex(v_P, Mul(v_Void, Value(3.0)))), Sub(GetIndex(v_P, Add(Mul(v_Metal2, Value(3.0)), Value(1.0))), GetIndex(v_P, Add(Mul(v_Void, Value(3.0)), Value(1.0)))), Sub(GetIndex(v_P, Add(Mul(v_Metal2, Value(3.0)), Value(2.0))), GetIndex(v_P, Add(Mul(v_Void, Value(3.0)), Value(2.0))))});
CallMethod(v_Rim, K_set, {v_Key, MakeObject({{K_P, MakeArray({v_Px, v_Py, v_Pz})}, {K_N, MakeArray({v_Nx, v_Ny, v_Nz})}, {K_Toward, v_Toward}, {K_Next, MakeArray({Neg(Value(1.0)), Neg(Value(1.0))})}, {K_Owner, ((Gt(GetIndex(v_Rupture, v_Void), Value(1.0)) && Gt(GetIndex(v_Hole, v_Void), Value(0.0))) ? Value(Neg(Value(1.0))) : Value(GetIndex(v_Owner, v_Void)))}})});
}
}
return GetIndex(v_Edges, v_Key);
return Value();
});
Value v_Join = MakeFn([=](const Value& Self_, Args A_) mutable -> Value {
Value v_A = A_[0];
Value v_B = A_[1];
{
Value t424_ = Iter(MakeArray({MakeArray({v_A, v_B}), MakeArray({v_B, v_A})}));
for (size_t t425_ = 0u; t425_ < Length(t424_); ++t425_) {
Value t426_ = ElementAt(t424_, t425_);
Value v_From = GetIndex(t426_, Value(0.0));
Value v_To = GetIndex(t426_, Value(1.0));
{
Value v_Entry = CallMethod(v_Rim, K_get, {v_From});
if (Lt(GetIndex(Get(v_Entry, K_Next), Value(0.0)), Value(0.0))) {
SetIndex(P3{Get(v_Entry, K_Next), Value(0.0), v_To});
} else {
if (Lt(GetIndex(Get(v_Entry, K_Next), Value(1.0)), Value(0.0))) {
SetIndex(P3{Get(v_Entry, K_Next), Value(1.0), v_To});
}
}
}
}
}
return Value();
});
{
Value v_I = Value(0.0);
for (; Lt(v_I, Sub(v_RowCount, Value(1.0))); PostAdd(v_I, 1.0)) {
{
{
Value v_J = Value(0.0);
for (; Lt(v_J, v_ColumnCount); PostAdd(v_J, 1.0)) {
{
Value v_Jn = Mod((Add(v_J, Value(1.0))), v_ColumnCount);
Value v_Corner = MakeArray({Add(Mul(v_I, v_ColumnCount), v_J), Add(Mul((Add(v_I, Value(1.0))), v_ColumnCount), v_J), Add(Mul((Add(v_I, Value(1.0))), v_ColumnCount), v_Jn), Add(Mul(v_I, v_ColumnCount), v_Jn)});
Value v_Kept = CallMethod(v_Corner, K_map, {MakeFn([=](const Value& Self_, Args A_) mutable -> Value {
Value v_K = A_[0];
return Value(Gt(GetIndex(v_Clip2, v_K), Value(0.0)));
return Value();
})});
Value v_Sum = Add(Add(Add(Value(ToNum(GetIndex(v_Kept, Value(0.0)))), Value(ToNum(GetIndex(v_Kept, Value(1.0))))), Value(ToNum(GetIndex(v_Kept, Value(2.0))))), Value(ToNum(GetIndex(v_Kept, Value(3.0)))));
if (SEq(v_Sum, Value(0.0))) {
continue;
}
if (SEq(v_Sum, Value(4.0))) {
{
CallMethod(v_Target, K_Quad, {Call(v_Whole, Value(), {GetIndex(v_Corner, Value(0.0))}), Call(v_Whole, Value(), {GetIndex(v_Corner, Value(1.0))}), Call(v_Whole, Value(), {GetIndex(v_Corner, Value(2.0))}), Call(v_Whole, Value(), {GetIndex(v_Corner, Value(3.0))})});
continue;
}
}
Value v_Keys = MakeArray({GetIndex(v_Corner, Value(0.0)), Add(GetIndex(v_Corner, Value(1.0)), v_Total), GetIndex(v_Corner, Value(3.0)), Add(GetIndex(v_Corner, Value(0.0)), v_Total)});
Value v_Ring = MakeArray(Args());
Value v_Cuts = MakeArray(Args());
{
Value v_E = Value(0.0);
for (; Lt(v_E, Value(4.0)); PostAdd(v_E, 1.0)) {
{
Value v_F = Mod((Add(v_E, Value(1.0))), Value(4.0));
if (Truthy(GetIndex(v_Kept, v_E))) {
CallMethod(v_Ring, K_push, {Call(v_Whole, Value(), {GetIndex(v_Corner, v_E)})});
}
if (!SEq(GetIndex(v_Kept, v_E), GetIndex(v_Kept, v_F))) {
{
CallMethod(v_Ring, K_push, {Call(v_Cut, Value(), {GetIndex(v_Keys, v_E), GetIndex(v_Corner, v_E), GetIndex(v_Corner, v_F)})});
CallMethod(v_Cuts, K_push, {GetIndex(v_Keys, v_E)});
}
}
}
}
}
{
Value v_E = Value(1.0);
for (; Lt(v_E, Sub(Get(v_Ring, K_length), Value(1.0))); PostAdd(v_E, 1.0)) {
CallMethod(v_Target, K_Triangle, {GetIndex(v_Ring, Value(0.0)), GetIndex(v_Ring, v_E), GetIndex(v_Ring, Add(v_E, Value(1.0)))});
}
}
if ((Truthy(v_Rim) && SEq(Get(v_Cuts, K_length), Value(2.0)))) {
Call(v_Join, Value(), {GetIndex(v_Cuts, Value(0.0)), GetIndex(v_Cuts, Value(1.0))});
}
}
}
}
}
}
}
return Value();
});
Value v_Loops = MakeFn([=](const Value& Self_, Args A_) mutable -> Value {
Value v_Rim = A_[0];
Value v_Out = MakeArray(Args());
Value v_Visited = NewSet(Args());
{
Value t427_ = Iter(CallMethod(v_Rim, K_keys, Args()));
for (size_t t428_ = 0u; t428_ < Length(t427_); ++t428_) {
Value v_Start = ElementAt(t427_, t428_);
{
if (Truthy(CallMethod(v_Visited, K_has, {v_Start}))) {
continue;
}
Value v_Loop = MakeArray(Args());
Value v_Cursor = v_Start;
while ((Ge(v_Cursor, Value(0.0)) && !Truthy(CallMethod(v_Visited, K_has, {v_Cursor})))) {
{
CallMethod(v_Visited, K_add, {v_Cursor});
Value v_Entry = CallMethod(v_Rim, K_get, {v_Cursor});
Value v_Last = GetIndex(v_Loop, Sub(Get(v_Loop, K_length), Value(1.0)));
if ((!Truthy(v_Last) || Gt(P2{Math_hypot({Sub(GetIndex(Get(v_Entry, K_P), Value(0.0)), GetIndex(Get(v_Last, K_P), Value(0.0))), Sub(GetIndex(Get(v_Entry, K_P), Value(1.0)), GetIndex(Get(v_Last, K_P), Value(1.0))), Sub(GetIndex(Get(v_Entry, K_P), Value(2.0)), GetIndex(Get(v_Last, K_P), Value(2.0)))}), Value(0.0025)}))) {
CallMethod(v_Loop, K_push, {v_Entry});
}
(v_Cursor = ([&]() -> Value { Value l_ = CallMethod(Get(v_Entry, K_Next), K_find, {MakeFn([=](const Value& Self_, Args A_) mutable -> Value {
Value v_K = A_[0];
return ([&]() -> Value { Value l_ = ([&]() -> Value { Value l_ = Value(Ge(v_K, Value(0.0))); if (!Truthy(l_)) return l_; return Value(!Truthy(CallMethod(v_Visited, K_has, {v_K}))); }()); if (!Truthy(l_)) return l_; return CallMethod(v_Rim, K_has, {v_K}); }());
return Value();
})}); if (!IsNullish(l_)) return l_; return Neg(Value(1.0)); }()));
}
}
if (Gt(Get(v_Loop, K_length), Value(4.0))) {
CallMethod(v_Out, K_push, {v_Loop});
}
}
}
}
return v_Out;
return Value();
});
Value v_EdgeDirections = MakeFn([=](const Value& Self_, Args A_) mutable -> Value {
Value v_Loop = A_[0];
return CallMethod(v_Loop, K_map, {MakeFn([=](const Value& Self_, Args A_) mutable -> Value {
Value v_Entry = A_[0];
Value v_I = A_[1];
Value v_A = Get(GetIndex(v_Loop, Mod((Sub(Add(v_I, Get(v_Loop, K_length)), Value(1.0))), Get(v_Loop, K_length))), K_P);
Value v_B = Get(GetIndex(v_Loop, Mod((Add(v_I, Value(1.0))), Get(v_Loop, K_length))), K_P);
Value v_T = MakeArray({Sub(GetIndex(v_B, Value(0.0)), GetIndex(v_A, Value(0.0))), Sub(GetIndex(v_B, Value(1.0)), GetIndex(v_A, Value(1.0))), Sub(GetIndex(v_B, Value(2.0)), GetIndex(v_A, Value(2.0)))});
Value v_G = MakeArray({Sub(Mul(GetIndex(v_T, Value(1.0)), GetIndex(Get(v_Entry, K_N), Value(2.0))), Mul(GetIndex(v_T, Value(2.0)), GetIndex(Get(v_Entry, K_N), Value(1.0)))), Sub(Mul(GetIndex(v_T, Value(2.0)), GetIndex(Get(v_Entry, K_N), Value(0.0))), Mul(GetIndex(v_T, Value(0.0)), GetIndex(Get(v_Entry, K_N), Value(2.0)))), Sub(Mul(GetIndex(v_T, Value(0.0)), GetIndex(Get(v_Entry, K_N), Value(1.0))), Mul(GetIndex(v_T, Value(1.0)), GetIndex(Get(v_Entry, K_N), Value(0.0))))});
Value v_L = Mul(P2{(([&]() -> Value { Value l_ = Math_hypot({GetIndex(v_G, Value(0.0)), GetIndex(v_G, Value(1.0)), GetIndex(v_G, Value(2.0))}); if (Truthy(l_)) return l_; return Value(1.0); }())), ((Lt(Add(Add(Mul(GetIndex(v_G, Value(0.0)), GetIndex(Get(v_Entry, K_Toward), Value(0.0))), Mul(GetIndex(v_G, Value(1.0)), GetIndex(Get(v_Entry, K_Toward), Value(1.0)))), Mul(GetIndex(v_G, Value(2.0)), GetIndex(Get(v_Entry, K_Toward), Value(2.0)))), Value(0.0)) ? Value(Neg(Value(1.0))) : Value(Value(1.0))))});
return MakeArray({Div(GetIndex(v_G, Value(0.0)), v_L), Div(GetIndex(v_G, Value(1.0)), v_L), Div(GetIndex(v_G, Value(2.0)), v_L)});
return Value();
})});
return Value();
});
Value v_SweepRim = MakeFn([=](const Value& Self_, Args A_) mutable -> Value {
Value v_Loop = A_[0];
Value v_Directions = A_[1];
Value v_Profile = A_[2];
Value v_Paint = A_[3];
Value v_Edge = A_[4];
if (IsUndef(v_Edge)) v_Edge = Value(0.0);
Set(v_Solid, K_Finish, v_Paint);
Value v_Rings = CallMethod(v_Profile, K_map, {MakeFn([=](const Value& Self_, Args A_) mutable -> Value {
Value t429_ = A_[0];
Value v_Reach = GetIndex(t429_, Value(0.0));
Value v_Rise = GetIndex(t429_, Value(1.0));
Value v_Ng = GetIndex(t429_, Value(2.0));
Value v_Nn = GetIndex(t429_, Value(3.0));
return CallMethod(v_Loop, K_map, {MakeFn([=](const Value& Self_, Args A_) mutable -> Value {
Value v_Entry = A_[0];
Value v_I = A_[1];
Value v_G = GetIndex(v_Directions, v_I);
Value v_Q = CallMethod(MakeArray({Value(0.0), Value(1.0), Value(2.0)}), K_map, {MakeFn([=](const Value& Self_, Args A_) mutable -> Value {
Value v_C = A_[0];
return Add(Add(GetIndex(Get(v_Entry, K_P), v_C), Mul(GetIndex(v_G, v_C), v_Reach)), Mul(GetIndex(Get(v_Entry, K_N), v_C), v_Rise));
return Value();
})});
Value v_M = CallMethod(MakeArray({Value(0.0), Value(1.0), Value(2.0)}), K_map, {MakeFn([=](const Value& Self_, Args A_) mutable -> Value {
Value v_C = A_[0];
return Add(Mul(GetIndex(v_G, v_C), v_Ng), Mul(GetIndex(Get(v_Entry, K_N), v_C), v_Nn));
return Value();
})});
Value v_L = ([&]() -> Value { Value l_ = Math_hypot({GetIndex(v_M, Value(0.0)), GetIndex(v_M, Value(1.0)), GetIndex(v_M, Value(2.0))}); if (Truthy(l_)) return l_; return Value(1.0); }());
return CallMethod(v_Solid, K_PlacedVertex, {GetIndex(v_Q, Value(0.0)), GetIndex(v_Q, Value(1.0)), GetIndex(v_Q, Value(2.0)), Div(GetIndex(v_M, Value(0.0)), v_L), Div(GetIndex(v_M, Value(1.0)), v_L), Div(GetIndex(v_M, Value(2.0)), v_L), GetIndex(v_Q, Value(0.0)), GetIndex(v_Q, Value(1.0)), GetIndex(v_Q, Value(2.0)), Value(0.0), v_Edge});
return Value();
})});
return Value();
})});
{
Value v_R = Value(0.0);
for (; Lt(v_R, Sub(Get(v_Rings, K_length), Value(1.0))); PostAdd(v_R, 1.0)) {
{
{
Value v_I = Value(0.0);
for (; Lt(v_I, Get(v_Loop, K_length)); PostAdd(v_I, 1.0)) {
{
Value v_J = Mod((Add(v_I, Value(1.0))), Get(v_Loop, K_length));
Value v_Span = Math_hypot({Sub(GetIndex(Get(GetIndex(v_Loop, v_I), K_P), Value(0.0)), GetIndex(Get(GetIndex(v_Loop, v_J), K_P), Value(0.0))), Sub(GetIndex(Get(GetIndex(v_Loop, v_I), K_P), Value(1.0)), GetIndex(Get(GetIndex(v_Loop, v_J), K_P), Value(1.0))), Sub(GetIndex(Get(GetIndex(v_Loop, v_I), K_P), Value(2.0)), GetIndex(Get(GetIndex(v_Loop, v_J), K_P), Value(2.0)))});
if (Gt(v_Span, Value(1.6))) {
continue;
}
CallMethod(v_Solid, K_Quad, {GetIndex(GetIndex(v_Rings, v_R), v_I), GetIndex(GetIndex(v_Rings, v_R), v_J), GetIndex(GetIndex(v_Rings, Add(v_R, Value(1.0))), v_J), GetIndex(GetIndex(v_Rings, Add(v_R, Value(1.0))), v_I)});
}
}
}
}
}
}
return Value();
});
Value v_ScatterShards = MakeFn([=](const Value& Self_, Args A_) mutable -> Value {
Value v_Loop = A_[0];
Value v_Directions = A_[1];
Value v_Depth = A_[2];
Set(v_Glass, K_Finish, Get(g_Finishes, K_Glass));
Value v_I = Value(0.0);
while (Lt(v_I, Get(v_Loop, K_length))) {
{
Value v_Span = Value(0.0);
Value v_J = v_I;
Value v_Width = CallMethod(v_Stream, K_Range, {Value(0.05), Value(0.2)});
while ((Lt(v_Span, v_Width) && Lt(v_J, Add(v_I, Div(Get(v_Loop, K_length), Value(4.0)))))) {
{
Value v_A = Get(GetIndex(v_Loop, Mod(v_J, Get(v_Loop, K_length))), K_P);
Value v_B = Get(GetIndex(v_Loop, Mod((Add(v_J, Value(1.0))), Get(v_Loop, K_length))), K_P);
(v_Span = Add(P2{v_Span, Math_hypot({Sub(GetIndex(v_A, Value(0.0)), GetIndex(v_B, Value(0.0))), Sub(GetIndex(v_A, Value(1.0)), GetIndex(v_B, Value(1.0))), Sub(GetIndex(v_A, Value(2.0)), GetIndex(v_B, Value(2.0)))})}));
PostAdd(v_J, 1.0);
}
}
Value v_Reach = (Truthy(CallMethod(v_Stream, K_Chance, {Value(0.25)})) ? Value(CallMethod(v_Stream, K_Range, {Value(0.2), Value(0.42)})) : Value(CallMethod(v_Stream, K_Range, {Value(0.02), Value(0.15)})));
Value v_Mid = GetIndex(P2{v_Loop, Mod(P2{Math_floor({Add(P2{v_I, Mul(P2{(Sub(v_J, v_I)), CallMethod(v_Stream, K_Range, {Value(0.2), Value(0.8)})})})}), Get(v_Loop, K_length)})});
Value v_Lean = GetIndex(P2{v_Directions, Mod(P2{Math_floor({Add(v_I, Mul((Sub(v_J, v_I)), Value(0.5)))}), Get(v_Loop, K_length)})});
Value v_Tip = CallMethod(MakeArray({Value(0.0), Value(1.0), Value(2.0)}), K_map, {MakeFn([=](const Value& Self_, Args A_) mutable -> Value {
Value v_C = A_[0];
return Sub(P2{Sub(P2{GetIndex(Get(v_Mid, K_P), v_C), Mul(P2{GetIndex(v_Lean, v_C), Math_min({v_Reach, Value(0.42)})})}), Mul(P2{GetIndex(Get(v_Mid, K_N), v_C), (Add(P2{v_Depth, CallMethod(v_Stream, K_Range, {Neg(Value(0.012)), Value(0.012)})}))})});
return Value();
})});
Value v_Apex = CallMethod(v_Glass, K_PlacedVertex, {GetIndex(v_Tip, Value(0.0)), GetIndex(v_Tip, Value(1.0)), GetIndex(v_Tip, Value(2.0)), GetIndex(Get(v_Mid, K_N), Value(0.0)), GetIndex(Get(v_Mid, K_N), Value(1.0)), GetIndex(Get(v_Mid, K_N), Value(2.0)), GetIndex(v_Tip, Value(0.0)), GetIndex(v_Tip, Value(1.0)), GetIndex(v_Tip, Value(2.0)), Value(1.0)});
Value v_Previous = Neg(Value(1.0));
{
Value v_K = v_I;
for (; Le(v_K, v_J); PostAdd(v_K, 1.0)) {
{
Value v_Entry = GetIndex(v_Loop, Mod(v_K, Get(v_Loop, K_length)));
Value v_Q = CallMethod(MakeArray({Value(0.0), Value(1.0), Value(2.0)}), K_map, {MakeFn([=](const Value& Self_, Args A_) mutable -> Value {
Value v_C = A_[0];
return Sub(GetIndex(Get(v_Entry, K_P), v_C), Mul(GetIndex(Get(v_Entry, K_N), v_C), v_Depth));
return Value();
})});
Value v_Foot = CallMethod(v_Glass, K_PlacedVertex, {GetIndex(v_Q, Value(0.0)), GetIndex(v_Q, Value(1.0)), GetIndex(v_Q, Value(2.0)), GetIndex(Get(v_Entry, K_N), Value(0.0)), GetIndex(Get(v_Entry, K_N), Value(1.0)), GetIndex(Get(v_Entry, K_N), Value(2.0)), GetIndex(v_Q, Value(0.0)), GetIndex(v_Q, Value(1.0)), GetIndex(v_Q, Value(2.0)), Value(1.0)});
if (Ge(v_Previous, Value(0.0))) {
CallMethod(v_Glass, K_Triangle, {v_Apex, v_Previous, v_Foot});
}
(v_Previous = v_Foot);
}
}
}
(v_I = Math_max({v_J, Add(v_I, Value(1.0))}));
}
}
return Value();
});
Value v_FinishRims = MakeFn([=](const Value& Self_, Args A_) mutable -> Value {
Value v_Rim = A_[0];
Value v_Setback = A_[1];
Value v_Lookup = A_[2];
Value v_WallDepth = A_[3];
{
Value t430_ = Iter(Call(v_Loops, Value(), {v_Rim}));
for (size_t t431_ = 0u; t431_ < Length(t430_); ++t431_) {
Value v_Loop = ElementAt(t430_, t431_);
{
Value v_Directions = Call(v_EdgeDirections, Value(), {v_Loop});
Value v_Torn = Value(Gt(P2{Get(CallMethod(v_Loop, K_filter, {MakeFn([=](const Value& Self_, Args A_) mutable -> Value {
Value v_Entry = A_[0];
return Value(Lt(Get(v_Entry, K_Owner), Value(0.0)));
return Value();
})}), K_length), Mul(Get(v_Loop, K_length), Value(0.3))}));
if (Truthy(v_Torn)) {
{
Call(v_SweepRim, Value(), {v_Loop, v_Directions, MakeArray({MakeArray({Value(0.0), Value(0.0), Neg(Value(1.0)), Value(0.4)}), MakeArray({Value(0.002), Neg(Value(0.005)), Neg(Value(1.0)), Neg(Value(0.4))})}), Get(g_Finishes, K_TornSteel), Value(1.0)});
continue;
}
}
Value v_Opening2 = Call(v_Lookup, Value(), {v_Loop});
if (!Truthy(v_Opening2)) {
continue;
}
Call(v_SweepRim, Value(), {v_Loop, v_Directions, MakeArray({MakeArray({Value(0.0), Value(0.0005), Neg(Value(1.0)), Value(0.2)}), MakeArray({Value(0.0), Neg(v_WallDepth), Neg(Value(1.0)), Value(0.0)})}), (SEq(Get(v_Opening2, K_Pane), S_39) ? Value(Get(g_Finishes, K_Rubber)) : Value(Get(g_Finishes, K_PaintedSteel)))});
if (Truthy(Get(v_Opening2, K_Trim))) {
{
Value t432_ = Get(v_Opening2, K_Trim);
Value v_Reach = Get(t432_, K_Reach);
Value v_Rise = Get(t432_, K_Height);
Call(v_SweepRim, Value(), {v_Loop, v_Directions, MakeArray({MakeArray({v_Reach, Neg(Value(0.001)), Value(1.0), Value(0.2)}), MakeArray({Mul(v_Reach, Value(0.92)), Mul(v_Rise, Value(0.8)), Value(0.8), Value(0.7)}), MakeArray({Mul(v_Reach, Value(0.6)), v_Rise, Value(0.0), Value(1.0)}), MakeArray({Mul(v_Reach, Value(0.1)), Mul(v_Rise, Value(0.85)), Neg(Value(0.5)), Value(0.9)}), MakeArray({Neg(Value(0.008)), Value(0.0), Neg(Value(1.0)), Value(0.3)}), MakeArray({Neg(Value(0.01)), Sub(Neg(Get(v_Opening2, K_Depth)), Mul(v_Setback, Value(0.0))), Neg(Value(1.0)), Value(0.0)})}), Get(Get(v_Opening2, K_Trim), K_Finish)});
}
}
if ((SEq(Get(v_Opening2, K_Pane), S_39) && SEq(Get(v_Opening2, K_Breakage), S_325))) {
Call(v_ScatterShards, Value(), {v_Loop, v_Directions, Get(v_Opening2, K_Depth)});
}
}
}
}
return Value();
});
Value v_Clip = NewTyped(TypedKind::Float32, {v_Total});
Value v_TearMargin = MakeFn([=](const Value& Self_, Args A_) mutable -> Value {
Value v_K = A_[0];
Value v_Limit = A_[1];
return Mul((Sub(v_Limit, GetIndex(v_Rupture, v_K))), Value(0.12));
return Value();
});
Value v_EdgeMark = MakeFn([=](const Value& Self_, Args A_) mutable -> Value {
Value v_K = A_[0];
return Math_max({Value(0.0), Math_min({Value(1.0), Div((Sub(GetIndex(v_Rupture, v_K), Value(0.45))), Value(0.55))})});
return Value();
});
Value v_StrainMark = MakeFn([=](const Value& Self_, Args A_) mutable -> Value {
Value v_K = A_[0];
return Mul(GetIndex(v_Strain, v_K), Value(1.3));
return Value();
});
Value v_Zero = MakeFn([=](const Value& Self_, Args A_) mutable -> Value {
return Value(0.0);
return Value();
});
{
Value v_K = Value(0.0);
for (; Lt(v_K, v_Total); PostAdd(v_K, 1.0)) {
SetIndex(P3{v_Clip, v_K, Math_min({GetIndex(v_Hole, v_K), Call(v_TearMargin, Value(), {v_K, Value(1.0)})})});
}
}
Value v_SkinRim = NewMap(Args());
Call(v_Trim, Value(), {v_Clip, v_Zero, Value(false), v_Solid, MakeFn([=](const Value& Self_, Args A_) mutable -> Value {
Value v_K = A_[0];
return ((Lt(Get(GetIndex(v_Columns, Mod(v_K, v_ColumnCount)), K_Arc), Mul(Get(v_Section, K_FloorEnd), Value(0.98))) && ((SEq(Get(GetIndex(v_Rows, BitOr(Div(v_K, v_ColumnCount), Value(0.0))), K_Direction), Value(0.0)) || Lt(GetIndex(v_N, Add(Mul(v_K, Value(3.0)), Value(1.0))), Neg(Value(0.7)))))) ? Value(Get(g_Finishes, K_Underbody)) : Value(Get(v_Spec, K_SkinFinish)));
return Value();
}), v_SkinRim, v_EdgeMark, v_StrainMark});
Call(v_FinishRims, Value(), {v_SkinRim, Value(0.0), MakeFn([=](const Value& Self_, Args A_) mutable -> Value {
Value v_Loop = A_[0];
return GetIndex(P2{Get(v_Spec, K_Apertures), Get(CallMethod(v_Loop, K_find, {MakeFn([=](const Value& Self_, Args A_) mutable -> Value {
Value v_E = A_[0];
return Value(Ge(Get(v_E, K_Owner), Value(0.0)));
return Value();
})}), K_Owner)});
return Value();
}), Get(v_Spec, K_Thickness)});
Value v_Opening = MakeFn([=](const Value& Self_, Args A_) mutable -> Value {
Value v_K = A_[0];
return (Ge(GetIndex(v_Owner, v_K), Value(0.0)) ? Value(GetIndex(Get(v_Spec, K_Apertures), GetIndex(v_Owner, v_K))) : Value(Null()));
return Value();
});
{
Value v_K = Value(0.0);
for (; Lt(v_K, v_Total); PostAdd(v_K, 1.0)) {
{
Value v_A = Call(v_Opening, Value(), {v_K});
SetIndex(P3{v_Clip, v_K, (((Truthy(v_A) && SEq(Get(v_A, K_Pane), S_39)) && !SEq(Get(v_A, K_Breakage), S_325)) ? Value(Math_min({Sub(Value(0.006), GetIndex(v_Hole, v_K)), Call(v_TearMargin, Value(), {v_K, Value(1.0)})})) : Value(Neg(Value(1.0))))});
}
}
}
Call(v_Trim, Value(), {v_Clip, MakeFn([=](const Value& Self_, Args A_) mutable -> Value {
Value v_K = A_[0];
return Neg((([&]() -> Value { Value l_ = GetQ(Call(v_Opening, Value(), {v_K}), K_Depth); if (!IsNullish(l_)) return l_; return Value(0.0); }())));
return Value();
}), Value(false), v_Glass, MakeFn([=](const Value& Self_, Args A_) mutable -> Value {
return Get(g_Finishes, K_Glass);
return Value();
}), Null(), v_Zero, MakeFn([=](const Value& Self_, Args A_) mutable -> Value {
Value v_K = A_[0];
return (SEq(P2{GetQ(Call(v_Opening, Value(), {v_K}), K_Breakage), S_326}) ? Value(Value(0.8)) : Value(Value(0.0)));
return Value();
})});
if (Truthy(CallMethod(Get(v_Spec, K_Apertures), K_some, {MakeFn([=](const Value& Self_, Args A_) mutable -> Value {
Value v_A = A_[0];
return Value(SEq(Get(v_A, K_Pane), S_38));
return Value();
})}))) {
{
{
Value v_K = Value(0.0);
for (; Lt(v_K, v_Total); PostAdd(v_K, 1.0)) {
{
Value v_A = Call(v_Opening, Value(), {v_K});
SetIndex(P3{v_Clip, v_K, ((Truthy(v_A) && SEq(Get(v_A, K_Pane), S_38)) ? Value(Math_min({Sub(Value(0.006), GetIndex(v_Hole, v_K)), GetIndex(v_Inner, v_K), Call(v_TearMargin, Value(), {v_K, Value(1.0)})})) : Value(Neg(Value(1.0))))});
}
}
}
Value v_LeafRim = NewMap(Args());
Call(v_Trim, Value(), {v_Clip, MakeFn([=](const Value& Self_, Args A_) mutable -> Value {
Value v_K = A_[0];
return Neg((([&]() -> Value { Value l_ = GetQ(Call(v_Opening, Value(), {v_K}), K_Depth); if (!IsNullish(l_)) return l_; return Value(0.0); }())));
return Value();
}), Value(false), v_Solid, MakeFn([=](const Value& Self_, Args A_) mutable -> Value {
Value v_K = A_[0];
return ([&]() -> Value { Value l_ = GetQ(Call(v_Opening, Value(), {v_K}), K_LeafFinish); if (!IsNullish(l_)) return l_; return Get(v_Spec, K_SkinFinish); }());
return Value();
}), v_LeafRim, v_EdgeMark, v_StrainMark});
{
Value t433_ = Iter(v_LeafRim);
for (size_t t434_ = 0u; t434_ < Length(t433_); ++t434_) {
Value t435_ = ElementAt(t433_, t434_);
Value v_Key = GetIndex(t435_, Value(0.0));
Value v_Entry = GetIndex(t435_, Value(1.0));
{
Value v_K = Mod(v_Key, v_Total);
if ((Gt(GetIndex(v_Inner, v_K), Value(0.2)) && Gt(GetIndex(v_Hole, v_K), Neg(Value(0.08))))) {
CallMethod(v_LeafRim, K_delete, {v_Key});
} else {
Set(v_Entry, K_Owner, Value(0.0));
}
}
}
}
Call(v_FinishRims, Value(), {v_LeafRim, Value(0.0), MakeFn([=](const Value& Self_, Args A_) mutable -> Value {
Value v_Loop = A_[0];
Value t436_ = Get(GetIndex(v_Loop, Value(0.0)), K_P);
Value v_X = GetIndex(t436_, Value(0.0));
Value v_Y = GetIndex(t436_, Value(1.0));
Value v_Z = GetIndex(t436_, Value(2.0));
Value v_Nearest = Null();
Value v_Shortest = Value(std::numeric_limits<double>::infinity());
{
Value t437_ = Iter(Get(v_Spec, K_Apertures));
for (size_t t438_ = 0u; t438_ < Length(t437_); ++t438_) {
Value v_A = ElementAt(t437_, t438_);
{
{
Value t439_ = Iter(([&]() -> Value { Value l_ = Get(v_A, K_Nested); if (!IsNullish(l_)) return l_; return MakeArray(Args()); }()));
for (size_t t440_ = 0u; t440_ < Length(t439_); ++t440_) {
Value v_Nested = ElementAt(t439_, t440_);
{
Value v_Across = ([&]() -> Value { Value l_ = Value(SEq(Get(v_Nested, K_Plane), S_41)); if (Truthy(l_)) return l_; return Value(SEq(Get(v_Nested, K_Plane), S_42)); }());
if ((SEq(Get(v_Nested, K_Plane), S_36) && Lt(v_Z, Value(0.0)))) {
continue;
}
if ((SEq(Get(v_Nested, K_Plane), S_37) && Gt(v_Z, Value(0.0)))) {
continue;
}
Value v_Reach = Add(P2{Math_abs({Sub(((Truthy(v_Across) ? Value(v_Z) : Value(v_X))), Get(v_Nested, K_U))}), Math_abs({Sub(v_Y, Get(v_Nested, K_V))})});
if (Lt(v_Reach, v_Shortest)) {
([&]() -> Value { Value s_ = MakeArray({v_Reach, v_Nested}); v_Shortest = GetIndex(s_, Value(0.0)); v_Nearest = GetIndex(s_, Value(1.0)); return s_; }());
}
}
}
}
}
}
}
return v_Nearest;
return Value();
}), Value(0.02)});
{
Value v_K = Value(0.0);
for (; Lt(v_K, v_Total); PostAdd(v_K, 1.0)) {
{
Value v_A = Call(v_Opening, Value(), {v_K});
Value v_Whole = CallMethodQ(GetQ(v_A, K_Nested), K_every, {MakeFn([=](const Value& Self_, Args A_) mutable -> Value {
Value v_Nested = A_[0];
return Value(!SEq(Get(v_Nested, K_Breakage), S_325));
return Value();
})});
SetIndex(P3{v_Clip, v_K, (((Truthy(v_A) && SEq(Get(v_A, K_Pane), S_38)) && Truthy(v_Whole)) ? Value(Math_min({Sub(Value(0.006), GetIndex(v_Inner, v_K)), Call(v_TearMargin, Value(), {v_K, Value(1.0)})})) : Value(Neg(Value(1.0))))});
}
}
}
Call(v_Trim, Value(), {v_Clip, MakeFn([=](const Value& Self_, Args A_) mutable -> Value {
Value v_K = A_[0];
return Sub(P2{Neg((([&]() -> Value { Value l_ = GetQ(Call(v_Opening, Value(), {v_K}), K_Depth); if (!IsNullish(l_)) return l_; return Value(0.0); }()))), Value(0.01)});
return Value();
}), Value(false), v_Glass, MakeFn([=](const Value& Self_, Args A_) mutable -> Value {
return Get(g_Finishes, K_Glass);
return Value();
}), Null(), v_Zero, v_Zero});
}
}
if (Truthy(Get(v_Spec, K_LinerFinish))) {
{
if (Truthy(v_Struck)) {
{
{
Value v_K = Value(0.0);
for (; Lt(v_K, v_Total); PostAdd(v_K, 1.0)) {
SetIndex(P3{v_Clip, v_K, ((Gt(GetIndex(v_Rupture, v_K), Value(0.5)) && SEq(Get(GetIndex(v_Rows, BitOr(Div(v_K, v_ColumnCount), Value(0.0))), K_Direction), Value(0.0))) ? Value(Math_min({Sub(GetIndex(v_Hole, v_K), Value(0.02)), Add(P2{Call(v_TearMargin, Value(), {v_K, Value(1.32)}), Mul(P2{(Sub(P2{F_SmoothNoise3(Value(), {Mul(GetIndex(v_Rest, Mul(v_K, Value(3.0))), Value(4.0)), Mul(GetIndex(v_Rest, Add(Mul(v_K, Value(3.0)), Value(1.0))), Value(4.0)), Value(7.0)}), Value(0.5)})), Value(0.07)})})})) : Value(Neg(Value(1.0))))});
}
}
Call(v_Trim, Value(), {v_Clip, MakeFn([=](const Value& Self_, Args A_) mutable -> Value {
return Mul(Neg(Get(v_Spec, K_Thickness)), Value(0.42));
return Value();
}), Value(false), v_Solid, MakeFn([=](const Value& Self_, Args A_) mutable -> Value {
return Get(g_Finishes, K_Insulation);
return Value();
}), Null(), v_Zero, v_Zero});
}
}
{
Value v_K = Value(0.0);
for (; Lt(v_K, v_Total); PostAdd(v_K, 1.0)) {
SetIndex(P3{v_Clip, v_K, Math_min({GetIndex(v_Hole, v_K), Call(v_TearMargin, Value(), {v_K, Value(1.75)})})});
}
}
Call(v_Trim, Value(), {v_Clip, MakeFn([=](const Value& Self_, Args A_) mutable -> Value {
return Neg(Get(v_Spec, K_Thickness));
return Value();
}), Value(true), v_Solid, MakeFn([=](const Value& Self_, Args A_) mutable -> Value {
return Get(v_Spec, K_LinerFinish);
return Value();
}), Null(), v_EdgeMark, v_Zero});
}
}
if ((Truthy(v_Struck) && Gt(Get(v_Spec, K_RibPitch), Value(0.0)))) {
{
Value v_Setback = Math_min({Value(0.026), Mul(Get(v_Spec, K_Thickness), Value(0.4))});
Value v_Member = MakeFn([=](const Value& Self_, Args A_) mutable -> Value {
Value v_Steps = A_[0];
Value v_Half = A_[1];
Value v_Tolerance = A_[2];
Box v_Run = NewBox(MakeArray(Args()));
Value v_Flush = MakeFn([=](const Value& Self_, Args A_) mutable -> Value {
if (Gt(Get((*v_Run), K_length), Value(2.0))) {
{
Set(v_Solid, K_Finish, Get(g_Finishes, K_RibSteel));
Value v_Previous = Null();
{
Value v_Q = Value(0.0);
for (; Lt(v_Q, Get((*v_Run), K_length)); PostAdd(v_Q, 1.0)) {
{
Value v_K = GetIndex((*v_Run), v_Q);
Value v_A = GetIndex(P2{(*v_Run), Math_max({Value(0.0), Sub(v_Q, Value(1.0))})});
Value v_B = GetIndex(P2{(*v_Run), Math_min({Sub(Get((*v_Run), K_length), Value(1.0)), Add(v_Q, Value(1.0))})});
Value v_T = CallMethod(MakeArray({Value(0.0), Value(1.0), Value(2.0)}), K_map, {MakeFn([=](const Value& Self_, Args A_) mutable -> Value {
Value v_C = A_[0];
return Sub(GetIndex(v_P, Add(Mul(v_B, Value(3.0)), v_C)), GetIndex(v_P, Add(Mul(v_A, Value(3.0)), v_C)));
return Value();
})});
Value v_M = CallMethod(MakeArray({Value(0.0), Value(1.0), Value(2.0)}), K_map, {MakeFn([=](const Value& Self_, Args A_) mutable -> Value {
Value v_C = A_[0];
return GetIndex(v_N, Add(Mul(v_K, Value(3.0)), v_C));
return Value();
})});
Value v_W = MakeArray({Sub(Mul(GetIndex(v_T, Value(1.0)), GetIndex(v_M, Value(2.0))), Mul(GetIndex(v_T, Value(2.0)), GetIndex(v_M, Value(1.0)))), Sub(Mul(GetIndex(v_T, Value(2.0)), GetIndex(v_M, Value(0.0))), Mul(GetIndex(v_T, Value(0.0)), GetIndex(v_M, Value(2.0)))), Sub(Mul(GetIndex(v_T, Value(0.0)), GetIndex(v_M, Value(1.0))), Mul(GetIndex(v_T, Value(1.0)), GetIndex(v_M, Value(0.0))))});
Value v_L = ([&]() -> Value { Value l_ = Math_hypot({GetIndex(v_W, Value(0.0)), GetIndex(v_W, Value(1.0)), GetIndex(v_W, Value(2.0))}); if (Truthy(l_)) return l_; return Value(1.0); }());
Value v_Fray = (Gt(GetIndex(v_Rupture, v_K), Value(1.0)) ? Value(Mul(P2{Mul(P2{(Sub(P2{F_SmoothNoise3(Value(), {Mul(GetIndex(v_Rest, Mul(v_K, Value(3.0))), Value(3.0)), Mul(GetIndex(v_Rest, Add(Mul(v_K, Value(3.0)), Value(1.0))), Value(3.0)), Value(11.0)}), Value(0.5)})), Value(0.2)}), Math_min({Value(1.0), Sub(GetIndex(v_Rupture, v_K), Value(1.0))})})) : Value(Value(0.0)));
Value v_Ring = MakeArray(Args());
{
Value t441_ = Iter(MakeArray({MakeArray({Neg(Value(1.0)), Value(0.0), Neg(Value(1.0)), Value(0.2)}), MakeArray({Neg(Value(1.0)), Neg(Value(1.0)), Neg(Value(0.6)), Neg(Value(1.0))}), MakeArray({Value(1.0), Neg(Value(1.0)), Value(0.6), Neg(Value(1.0))}), MakeArray({Value(1.0), Value(0.0), Value(1.0), Value(0.2)}), MakeArray({Value(1.0), Value(0.0), Value(0.0), Value(1.0)}), MakeArray({Neg(Value(1.0)), Value(0.0), Value(0.0), Value(1.0)})}));
for (size_t t442_ = 0u; t442_ < Length(t441_); ++t442_) {
Value t443_ = ElementAt(t441_, t442_);
Value v_U = GetIndex(t443_, Value(0.0));
Value v_V = GetIndex(t443_, Value(1.0));
Value v_Nu = GetIndex(t443_, Value(2.0));
Value v_Nv = GetIndex(t443_, Value(3.0));
{
Value v_Q3 = CallMethod(MakeArray({Value(0.0), Value(1.0), Value(2.0)}), K_map, {MakeFn([=](const Value& Self_, Args A_) mutable -> Value {
Value v_C = A_[0];
return Add(Add(GetIndex(v_P, Add(Mul(v_K, Value(3.0)), v_C)), Mul(Div(GetIndex(v_W, v_C), v_L), (Add(Mul(v_U, v_Half), v_Fray)))), Mul(GetIndex(v_M, v_C), (Add(Add(Neg(v_Setback), Mul(v_V, Value(0.034))), Mul(v_Fray, Value(0.5))))));
return Value();
})});
Value v_Nd = CallMethod(MakeArray({Value(0.0), Value(1.0), Value(2.0)}), K_map, {MakeFn([=](const Value& Self_, Args A_) mutable -> Value {
Value v_C = A_[0];
return Add(Mul(Div(GetIndex(v_W, v_C), v_L), v_Nu), Mul(GetIndex(v_M, v_C), v_Nv));
return Value();
})});
CallMethod(v_Ring, K_push, {CallMethod(v_Solid, K_PlacedVertex, {GetIndex(v_Q3, Value(0.0)), GetIndex(v_Q3, Value(1.0)), GetIndex(v_Q3, Value(2.0)), GetIndex(v_Nd, Value(0.0)), GetIndex(v_Nd, Value(1.0)), GetIndex(v_Nd, Value(2.0)), GetIndex(v_Q3, Value(0.0)), GetIndex(v_Q3, Value(1.0)), GetIndex(v_Q3, Value(2.0)), GetIndex(v_Strain, v_K), Value(0.0)})});
}
}
}
if (Truthy(v_Previous)) {
{
Value t444_ = Iter(MakeArray({MakeArray({Value(0.0), Value(1.0)}), MakeArray({Value(1.0), Value(2.0)}), MakeArray({Value(2.0), Value(3.0)}), MakeArray({Value(4.0), Value(5.0)})}));
for (size_t t445_ = 0u; t445_ < Length(t444_); ++t445_) {
Value t446_ = ElementAt(t444_, t445_);
Value v_A0 = GetIndex(t446_, Value(0.0));
Value v_B0 = GetIndex(t446_, Value(1.0));
CallMethod(v_Solid, K_Quad, {GetIndex(v_Previous, v_A0), GetIndex(v_Previous, v_B0), GetIndex(v_Ring, v_B0), GetIndex(v_Ring, v_A0)});
}
}
}
(v_Previous = v_Ring);
}
}
}
}
}
((*v_Run) = MakeArray(Args()));
return Value();
});
{
Value t447_ = Iter(v_Steps);
for (size_t t448_ = 0u; t448_ < Length(t447_); ++t448_) {
Value v_K = ElementAt(t447_, t448_);
{
if ((Lt(GetIndex(v_Hole, v_K), Value(0.035)) || Gt(GetIndex(v_Rupture, v_K), v_Tolerance))) {
Call(v_Flush, Value(), Args());
} else {
CallMethod((*v_Run), K_push, {v_K});
}
}
}
}
Call(v_Flush, Value(), Args());
return Value();
});
Value v_NextRib = Add(v_RearX, Value(0.3));
{
Value v_I = Value(0.0);
for (; Lt(v_I, v_RowCount); PostAdd(v_I, 1.0)) {
{
if ((!SEq(Get(GetIndex(v_Rows, v_I), K_Direction), Value(0.0)) || Lt(Get(GetIndex(v_Rows, v_I), K_X), v_NextRib))) {
continue;
}
(v_NextRib = Add(Get(GetIndex(v_Rows, v_I), K_X), Get(v_Spec, K_RibPitch)));
Value v_Steps = MakeArray(Args());
{
Value v_J = Value(0.0);
for (; Lt(v_J, v_ColumnCount); PostAdd(v_J, 1.0)) {
if (Gt(Get(GetIndex(v_Columns, v_J), K_Arc), Get(v_Section, K_FloorEnd))) {
CallMethod(v_Steps, K_push, {Add(Mul(v_I, v_ColumnCount), v_J)});
}
}
}
if (Truthy(CallMethod(v_Steps, K_some, {MakeFn([=](const Value& Self_, Args A_) mutable -> Value {
Value v_K = A_[0];
return Value(Gt(GetIndex(v_Rupture, v_K), Value(0.7)));
return Value();
})}))) {
Call(v_Member, Value(), {v_Steps, Value(0.028), Value(2.1)});
}
}
}
}
{
Value t449_ = Iter(MakeArray({Value(0.12), Value(0.3), Value(0.72), Value(1.15), Value(1.45)}));
for (size_t t450_ = 0u; t450_ < Length(t449_); ++t450_) {
Value v_Share = ElementAt(t449_, t450_);
{
Value v_Goal = Add(Get(v_Section, K_FloorEnd), Mul((Sub(Get(v_Section, K_SideEnd), Get(v_Section, K_FloorEnd))), v_Share));
Value v_J = CallMethod(v_ArcRows, K_findIndex, {MakeFn([=](const Value& Self_, Args A_) mutable -> Value {
Value v_Arc = A_[0];
return Value(Ge(v_Arc, v_Goal));
return Value();
})});
{
Value t451_ = Iter((Gt(v_J, Value(0.0)) ? Value(MakeArray({v_J, Sub(v_ColumnCount, v_J)})) : Value(MakeArray(Args()))));
for (size_t t452_ = 0u; t452_ < Length(t451_); ++t452_) {
Value v_Column = ElementAt(t451_, t452_);
{
Value v_Steps = MakeArray(Args());
{
Value v_I = Get(v_RearRows, K_length);
for (; Lt(v_I, Sub(v_RowCount, Get(v_FrontRows, K_length))); PostAdd(v_I, 1.0)) {
CallMethod(v_Steps, K_push, {Add(Mul(v_I, v_ColumnCount), v_Column)});
}
}
if (Truthy(CallMethod(v_Steps, K_some, {MakeFn([=](const Value& Self_, Args A_) mutable -> Value {
Value v_K = A_[0];
return Value(Gt(GetIndex(v_Rupture, v_K), Value(0.7)));
return Value();
})}))) {
Call(v_Member, Value(), {v_Steps, Value(0.018), Value(1.8)});
}
}
}
}
}
}
}
}
}
return MakeObject({{K_Section, v_Section}, {K_SidePoint, MakeFn([=](const Value& Self_, Args A_) mutable -> Value {
Value v_X = A_[0];
Value v_Y = A_[1];
Value v_Side = A_[2];
return MakeArray({v_X, v_Y, Mul(P2{v_Side, F_HalfWidthAt(Value(), {v_Section, v_Y})})});
return Value();
})}, {K_FrontPoint, MakeFn([=](const Value& Self_, Args A_) mutable -> Value {
Value v_Z = A_[0];
Value v_Y = A_[1];
Value v_Direction = A_[2];
Value v_Best = Neg(Value(1.0));
Value v_Shortest = Value(std::numeric_limits<double>::infinity());
{
Value v_I = Value(0.0);
for (; Lt(v_I, v_RowCount); PostAdd(v_I, 1.0)) {
{
if ((!SEq(Get(GetIndex(v_Rows, v_I), K_Direction), v_Direction) || Lt(Get(GetIndex(v_Rows, v_I), K_Push), Value(0.05)))) {
continue;
}
{
Value v_J = Value(0.0);
for (; Lt(v_J, v_ColumnCount); PostAdd(v_J, 1.0)) {
{
Value v_K = Add(Mul(v_I, v_ColumnCount), v_J);
Value v_Reach = Math_hypot({Sub(GetIndex(v_Rest, Add(Mul(v_K, Value(3.0)), Value(2.0))), v_Z), Sub(GetIndex(v_Rest, Add(Mul(v_K, Value(3.0)), Value(1.0))), v_Y)});
if (Lt(v_Reach, v_Shortest)) {
([&]() -> Value { Value s_ = MakeArray({v_Reach, v_K}); v_Shortest = GetIndex(s_, Value(0.0)); v_Best = GetIndex(s_, Value(1.0)); return s_; }());
}
}
}
}
}
}
}
return MakeObject({{K_Point, MakeArray({GetIndex(v_Rest, Mul(v_Best, Value(3.0))), v_Y, v_Z})}, {K_Normal, MakeArray({GetIndex(v_N, Mul(v_Best, Value(3.0))), GetIndex(v_N, Add(Mul(v_Best, Value(3.0)), Value(1.0))), GetIndex(v_N, Add(Mul(v_Best, Value(3.0)), Value(2.0)))})}});
return Value();
})}});
return Value();
}

static Value F_ConstructLettering(const Value& This, Args A_)
{
Value v_B = A_[0];
Value v_Places2 = A_[1];
Value v_Bake = A_[2];
Value v_A = New(g_SurfaceAccumulator, Args());
Set(v_A, K_Finish, MakeObject({{K_Colour, MakeArray({Value(1.0), Value(1.0), Value(1.0)})}, {K_Roughness, Value(0.4)}, {K_Metalness, Value(0.0)}}));
Value v_Reading = NewTyped(TypedKind::Float64, {Value(5.0)});
{
Value t453_ = Iter(v_Places2);
for (size_t t454_ = 0u; t454_ < Length(t453_); ++t454_) {
Value t455_ = ElementAt(t453_, t454_);
Value v_Place = Get(t455_, K_Place);
Value v_Entry = Get(t455_, K_Entry);
{
Value v_Hull = ([&]() -> Value { Value l_ = CallMethod(Get(v_B, K_Hulls), K_find, {MakeFn([=](const Value& Self_, Args A_) mutable -> Value {
Value v_H2 = A_[0];
return ([&]() -> Value { Value l_ = ([&]() -> Value { Value l_ = Value(Le(P2{Math_abs({Sub(Get(v_Place, K_X), Get(v_H2, K_CentreX))}), Add(Div(Get(v_H2, K_Length), Value(2.0)), Value(0.05))})); if (!Truthy(l_)) return l_; return Value(Gt(Get(v_Place, K_Y), Get(Get(v_H2, K_Section), K_FloorY))); }()); if (!Truthy(l_)) return l_; return Value(Lt(Get(v_Place, K_Y), Get(Get(v_H2, K_Section), K_RoofY))); }());
return Value();
})}); if (!IsNullish(l_)) return l_; return GetIndex(Get(v_B, K_Hulls), Value(0.0)); }());
Value v_Section = F_ConstructSection(Value(), {Get(v_Hull, K_Section)});
Value v_H = Mul(Get(v_Place, K_Height), Value(1.35));
Value v_W = Mul(v_H, Get(v_Entry, K_Aspect));
Value v_Nx = Math_max({Value(2.0), Math_ceil({Div(v_W, ((Truthy(v_Bake) ? Value(Value(0.06)) : Value(Value(0.3)))))})});
Value v_Ny = Math_max({Value(2.0), Math_ceil({Div(v_H, ((Truthy(v_Bake) ? Value(Value(0.06)) : Value(Value(0.12)))))})});
Value v_Rise = Add(P2{CallMethod(Get(v_Hull, K_Reliefs), K_reduce, {MakeFn([=](const Value& Self_, Args A_) mutable -> Value {
Value v_M = A_[0];
Value v_R = A_[1];
return Math_max({v_M, Get(v_R, K_Depth)});
return Value();
}), Value(0.0)}), Value(0.004)});
{
Value t456_ = Iter((SEq(Get(v_Place, K_Side), Value(0.0)) ? Value(MakeArray({Value(1.0), Neg(Value(1.0))})) : Value(MakeArray({Get(v_Place, K_Side)}))));
for (size_t t457_ = 0u; t457_ < Length(t456_); ++t457_) {
Value v_Side = ElementAt(t456_, t457_);
{
Value v_Grid = MakeArray(Args());
Value v_Open = MakeArray(Args());
{
Value v_I = Value(0.0);
for (; Le(v_I, v_Nx); PostAdd(v_I, 1.0)) {
{
{
Value v_J = Value(0.0);
for (; Le(v_J, v_Ny); PostAdd(v_J, 1.0)) {
{
Value v_X = Add(Get(v_Place, K_X), Mul((Sub(Div(v_I, v_Nx), Value(0.5))), v_W));
Value v_Y = Add(Get(v_Place, K_Y), Mul((Sub(Div(v_J, v_Ny), Value(0.5))), v_H));
Value v_Z = Mul(P2{v_Side, (Add(P2{F_HalfWidthAt(Value(), {v_Section, v_Y}), v_Rise}))});
CallMethod(v_Reading, K_fill, {Value(0.0)});
CallMethodQ(v_Bake, K_Displace, {v_X, v_Y, v_Z, v_Reading, Value(true)});
CallMethod(v_Open, K_push, {Value(Gt(GetIndex(v_Reading, Value(4.0)), Value(0.8)))});
Value v_U = (Gt(v_Side, Value(0.0)) ? Value(Div(v_I, v_Nx)) : Value(Sub(Value(1.0), Div(v_I, v_Nx))));
Value v_Cu = Div((Add(Get(v_Entry, K_Column), Div(Mul(Mul(v_U, Get(v_Entry, K_Aspect)), (Div(Value(1.0), g_AtlasRows))), (Div(Value(1.0), g_AtlasColumns))))), g_AtlasColumns);
Value v_Cv = Sub(Value(1.0), Div((Sub(Add(Get(v_Entry, K_Row), Value(1.0)), Div(v_J, v_Ny))), g_AtlasRows));
CallMethod(v_Grid, K_push, {CallMethod(v_A, K_PlacedVertex, {Add(v_X, GetIndex(v_Reading, Value(0.0))), Add(v_Y, GetIndex(v_Reading, Value(1.0))), Add(v_Z, GetIndex(v_Reading, Value(2.0))), Value(0.0), Value(0.0), v_Side, v_Cu, v_Cv, Value(0.0), GetIndex(v_Reading, Value(3.0))})});
}
}
}
}
}
}
{
Value v_I = Value(0.0);
for (; Lt(v_I, v_Nx); PostAdd(v_I, 1.0)) {
{
{
Value v_J = Value(0.0);
for (; Lt(v_J, v_Ny); PostAdd(v_J, 1.0)) {
{
Value v_Q = MakeArray({Add(Mul(v_I, (Add(v_Ny, Value(1.0)))), v_J), Add(Mul((Add(v_I, Value(1.0))), (Add(v_Ny, Value(1.0)))), v_J), Add(Add(Mul((Add(v_I, Value(1.0))), (Add(v_Ny, Value(1.0)))), v_J), Value(1.0)), Add(Add(Mul(v_I, (Add(v_Ny, Value(1.0)))), v_J), Value(1.0))});
if (!Truthy(CallMethod(v_Q, K_some, {MakeFn([=](const Value& Self_, Args A_) mutable -> Value {
Value v_K = A_[0];
return GetIndex(v_Open, v_K);
return Value();
})}))) {
CallMethod(v_A, K_Quad, {GetIndex(v_Grid, GetIndex(v_Q, Value(0.0))), GetIndex(v_Grid, GetIndex(v_Q, Value(1.0))), GetIndex(v_Grid, GetIndex(v_Q, Value(2.0))), GetIndex(v_Grid, GetIndex(v_Q, Value(3.0)))});
}
}
}
}
}
}
}
}
}
}
}
}
}
return CallMethod(v_A, K_Finalize, Args());
return Value();
}

static Value F_BakeCar(const Value& This, Args A_)
{
Value v_B = A_[0];
Value v_Damage = A_[1];
Value v_Bake = A_[2];
Value v_Couplings = A_[3];
Value v_S = A_[4];
Value v_Solid = New(g_SurfaceAccumulator, Args());
Value v_Glass = New(g_SurfaceAccumulator, Args());
Set(P2{v_Solid, Set(v_Glass, K_Soot, Get(v_Damage, K_Soot))}, K_Soot);
Set(P2{v_Solid, Set(v_Glass, K_Rust, Get(v_Damage, K_Rust))}, K_Rust);
Value v_Surfaces = CallMethod(Get(v_B, K_Hulls), K_map, {MakeFn([=](const Value& Self_, Args A_) mutable -> Value {
Value v_Hull = A_[0];
Value v_I = A_[1];
return F_ConstructHull(Value(), {([&]() -> Value { Value o_ = NewObject(); Assign(o_, v_Hull); Set(o_, K_GlassLoss, Get(v_Damage, K_GlassLoss)); return o_; }()), v_Solid, v_Glass, v_Bake, CallMethod(v_S, K_Branch, {Concat({S_328, v_I, S_46})})});
return Value();
})});
Value t458_ = MakeArray({Get(v_Solid, K_VertexCount), Get(v_Solid, K_IndexCount), Get(v_Glass, K_VertexCount), Get(v_Glass, K_IndexCount)});
Value v_SolidStart = GetIndex(t458_, Value(0.0));
Value v_SolidIndex = GetIndex(t458_, Value(1.0));
Value v_GlassStart = GetIndex(t458_, Value(2.0));
Value v_GlassIndex = GetIndex(t458_, Value(3.0));
CallMethod(v_B, K_Fit, {v_Solid, v_Glass, v_Surfaces, CallMethod(v_S, K_Branch, {S_329})});
F_ConstructCouplingFixture(Value(), {Get(v_Couplings, K_Front), v_Solid, Div(Get(v_B, K_Length), Value(2.0)), Value(1.0)});
F_ConstructCouplingFixture(Value(), {Get(v_Couplings, K_Rear), v_Solid, Div(Neg(Get(v_B, K_Length)), Value(2.0)), Neg(Value(1.0))});
if (Truthy(v_Bake)) {
{
CallMethod(v_Solid, K_DeformFrom, {v_SolidStart, v_SolidIndex, v_Bake});
CallMethod(v_Glass, K_DeformFrom, {v_GlassStart, v_GlassIndex, v_Bake});
F_HangLooseCables(Value(), {v_Solid, v_B, v_Bake, CallMethod(v_S, K_Branch, {S_330})});
}
}
return MakeObject({{K_Solid, CallMethod(v_Solid, K_Finalize, Args())}, {K_Glass, CallMethod(v_Glass, K_Finalize, Args())}});
return Value();
}

static Value F_HangLooseCables(const Value& This, Args A_)
{
Value v_A = A_[0];
Value v_B = A_[1];
Value v_Bake = A_[2];
Value v_S = A_[3];
Value v_Out = NewTyped(TypedKind::Float64, {Value(5.0)});
Value v_Hung = Value(0.0);
{
Value v_Attempt = Value(0.0);
for (; (Lt(v_Attempt, Value(260.0)) && Lt(v_Hung, Value(14.0))); PostAdd(v_Attempt, 1.0)) {
{
Value v_X = Mul(P2{CallMethod(v_S, K_Range, {Neg(Value(0.48)), Value(0.48)}), Get(v_B, K_Length)});
Value v_Y = CallMethod(v_S, K_Range, {Add(Get(v_B, K_SillY), Value(0.9)), Sub(Get(v_B, K_RoofY), Value(0.25))});
Value v_Z = Mul(P2{CallMethod(v_S, K_Choose, {MakeArray({Neg(Value(1.0)), Value(1.0)})}), (Sub(Get(v_B, K_HalfWidth), Value(0.06)))});
CallMethod(v_Bake, K_Displace, {v_X, v_Y, v_Z, v_Out, Value(false)});
if ((Lt(GetIndex(v_Out, Value(4.0)), Value(0.85)) || Gt(GetIndex(v_Out, Value(4.0)), Value(1.5)))) {
continue;
}
PostAdd(v_Hung, 1.0);
Value v_Start = MakeArray({Add(v_X, GetIndex(v_Out, Value(0.0))), Add(v_Y, GetIndex(v_Out, Value(1.0))), Add(v_Z, GetIndex(v_Out, Value(2.0)))});
Value v_Drop = CallMethod(v_S, K_Range, {Value(0.35), Value(1.3)});
Value v_Sway = MakeArray({CallMethod(v_S, K_Range, {Neg(Value(0.3)), Value(0.3)}), Value(0.0), Mul(P2{Math_sign({v_Z}), CallMethod(v_S, K_Range, {Neg(Value(0.1)), Value(0.4)})})});
Value v_Path = MakeArray(Args());
{
Value v_K = Value(0.0);
for (; Le(v_K, Value(12.0)); PostAdd(v_K, 1.0)) {
{
Value v_T = Div(v_K, Value(12.0));
CallMethod(v_Path, K_push, {MakeArray({Add(P2{Add(GetIndex(v_Start, Value(0.0)), Mul(GetIndex(v_Sway, Value(0.0)), v_T)), Mul(P2{Math_sin({Add(Mul(v_T, Value(5.0)), v_X)}), Value(0.035)})}), Sub(GetIndex(v_Start, Value(1.0)), Mul(v_Drop, Pow(v_T, Value(1.35)))), Add(P2{GetIndex(v_Start, Value(2.0)), Mul(P2{GetIndex(v_Sway, Value(2.0)), Math_sin({Mul(v_T, Value(2.2))})})})})});
}
}
}
Set(P2{v_A, (Truthy(CallMethod(v_S, K_Chance, {Value(0.6)})) ? Value(Get(g_Finishes, K_Cable)) : Value((Truthy(CallMethod(v_S, K_Chance, {Value(0.5)})) ? Value(Get(g_Finishes, K_SignalRed)) : Value(Get(g_Finishes, K_Copper)))))}, K_Finish);
CallMethod(v_A, K_Tube, {v_Path, CallMethod(v_S, K_Range, {Value(0.006), Value(0.015)}), Value(6.0)});
}
}
}
return Value();
}

static Value F_ConstructTrain(const Value& This, Args A_)
{
Value v_Request = A_[0];
Value v_Fields = A_[1];
Value v_Report = A_[2];
Value v_Seed = UShr(Get(v_Request, K_Seed), Value(0.0));
Value v_S = New(g_SeedStream, {v_Seed});
Value v_ConsistKey = (SEq(Get(v_Request, K_Consist), S_331) ? Value(F_ResolveConsist(Value(), {v_Seed})) : Value(Get(v_Request, K_Consist)));
Value v_Consist = GetIndex(g_Consists, v_ConsistKey);
Box v_Types = NewBox(CallMethod(v_Consist, K_Cars, {CallMethod(v_S, K_Branch, {S_332})}));
if (!SEq(Get(v_Request, K_CarCount), Null())) {
((*v_Types) = F_ResizeConsist(Value(), {(*v_Types), Get(v_Request, K_CarCount)}));
}
((*v_Types) = CallMethod((*v_Types), K_map, {MakeFn([=](const Value& Self_, Args A_) mutable -> Value {
Value v_Type = A_[0];
Value v_I = A_[1];
return ([&]() -> Value { Value l_ = GetQ(GetIndex(Get(v_Request, K_Overrides), v_I), K_CarType); if (!IsNullish(l_)) return l_; return v_Type; }());
return Value();
})}));
Value v_Livery = F_ConstructLivery(Value(), {v_Seed, Get(v_Consist, K_Era), Get(v_Consist, K_Tram), Get(v_Consist, K_Bare), CallMethod(v_S, K_Branch, {S_333})});
Value v_Total = Get((*v_Types), K_length);
Value v_DesignStream = CallMethod(v_S, K_Branch, {S_334});
Value v_Blueprints = CallMethod((*v_Types), K_map, {MakeFn([=](const Value& Self_, Args A_) mutable -> Value {
Value v_Type = A_[0];
Value v_I = A_[1];
return CallMethod(GetIndex(g_CarTypes, v_Type), K_Construct, {v_DesignStream, v_I, v_Total});
return Value();
})});
Value v_VehicleNumber = F_ResolveVehicleNumber(Value(), {v_Seed});
Value v_Digits = Mod(P2{F_ScrambleSeed(Value(), {BitXor(v_Seed, Value(625341585.0))}), Value(9000.0)});
Value v_Joints = CallMethod(MethodCall{CallMethod(v_Blueprints, K_slice, {Value(0.0), Neg(Value(1.0))}), K_map, {MakeFn([=](const Value& Self_, Args A_) mutable -> Value {
Value v_B = A_[0];
Value v_I = A_[1];
return ([&]() -> Value { Value l_ = GetQ(GetIndex(Get(v_Request, K_Overrides), v_I), K_Coupling); if (!IsNullish(l_)) return l_; return (((Truthy(GetQ(GetIndex(Get(v_Request, K_Overrides), Add(v_I, Value(1.0))), K_CarType)) || Truthy(GetQ(GetIndex(Get(v_Request, K_Overrides), v_I), K_CarType))) ? Value(S_56) : Value(Get(Get(v_B, K_Couplings), K_Rear)))); }());
return Value();
})}});
Value v_Faces = CallMethod(v_Blueprints, K_map, {MakeFn([=](const Value& Self_, Args A_) mutable -> Value {
Value v_B = A_[0];
Value v_I = A_[1];
return (MakeObject({{K_Front, (SEq(v_I, Value(0.0)) ? Value(Get(Get(v_B, K_Couplings), K_Front)) : Value(GetIndex(v_Joints, Sub(v_I, Value(1.0)))))}, {K_Rear, (SEq(v_I, Sub(v_Total, Value(1.0))) ? Value(([&]() -> Value { Value l_ = GetQ(GetIndex(Get(v_Request, K_Overrides), v_I), K_Coupling); if (!IsNullish(l_)) return l_; return Get(Get(v_B, K_Couplings), K_Rear); }())) : Value(GetIndex(v_Joints, v_I)))}}));
return Value();
})});
Value v_Train = MakeObject({{K_Consist, v_ConsistKey}, {K_Label, Get(v_Consist, K_Label)}, {K_Period, Get(v_Consist, K_Period)}, {K_Livery, v_Livery}, {K_VehicleNumber, v_VehicleNumber}, {K_Speed, Get(v_Consist, K_Speed)}, {K_Cars, MakeArray(Args())}, {K_Spacing, MakeArray(Args())}, {K_TotalLength, Value(0.0)}, {K_Surfaces, MakeObject({})}, {K_Bogies, MakeObject({})}, {K_Couplings, MakeObject({})}, {K_Atlas, MakeArray(Args())}, {K_TriangleCount, Value(0.0)}});
Value v_Register = MakeFn([=](const Value& Self_, Args A_) mutable -> Value {
Value v_Text = A_[0];
Value v_Category = A_[1];
Value v_Known = CallMethod(Get(v_Train, K_Atlas), K_find, {MakeFn([=](const Value& Self_, Args A_) mutable -> Value {
Value v_Entry2 = A_[0];
return ([&]() -> Value { Value l_ = Value(SEq(Get(v_Entry2, K_Text), v_Text)); if (!Truthy(l_)) return l_; return Value(SEq(Get(v_Entry2, K_Category), v_Category)); }());
return Value();
})});
if (Truthy(v_Known)) {
return v_Known;
}
Value v_Slot = Get(Get(v_Train, K_Atlas), K_length);
Value v_Entry = MakeObject({{K_Text, v_Text}, {K_Category, v_Category}, {K_Column, Mod(v_Slot, g_AtlasColumns)}, {K_Row, Mod(P2{Math_floor({Div(v_Slot, g_AtlasColumns)}), g_AtlasRows})}, {K_Aspect, (SEq(v_Category, S_74) ? Value(Value(1.0)) : Value(Math_min({Value(8.0), Add(Mul(Get(v_Text, K_length), Value(0.58)), Value(0.4))})))}});
CallMethod(Get(v_Train, K_Atlas), K_push, {v_Entry});
return v_Entry;
return Value();
});
CallMethod(v_Blueprints, K_forEach, {MakeFn([=](const Value& Self_, Args A_) mutable -> Value {
Value v_B = A_[0];
Value v_I = A_[1];
Value v_Override = ([&]() -> Value { Value l_ = GetIndex(Get(v_Request, K_Overrides), v_I); if (!IsNullish(l_)) return l_; return MakeObject({}); }());
Value v_DamageKey = ([&]() -> Value { Value l_ = Get(v_Override, K_Damage); if (!IsNullish(l_)) return l_; return Get(v_Request, K_Damage); }());
Value v_Damage = GetIndex(g_DamageDefinitions, v_DamageKey);
Value v_Severity = Get(v_Request, K_Severity);
Value v_LoadStream = CallMethod(v_S, K_Branch, {Concat({S_335, v_DamageKey, S_46, v_I, S_46})});
Value v_Loads = (Truthy(v_Fields) ? Value(CallMethod(v_Damage, K_Loads, {v_I, v_Total, Div(Get(v_B, K_Length), Value(2.0)), v_Severity, v_LoadStream})) : Value(MakeArray(Args())));
Value v_Bake = ((Truthy(v_Fields) && Truthy(Get(v_Loads, K_length))) ? Value(New(g_DamageBake, {v_Fields, v_Loads, Get(v_B, K_HalfWidth), Get(v_B, K_SillY), Get(v_B, K_RoofY)})) : Value(Null()));
Value v_Alike = Concat({S_46, GetIndex((*v_Types), v_I), S_336, Mod(v_I, Value(3.0)), S_336, Value(SEq(v_I, Value(0.0))), S_336, Value(SEq(v_I, Sub(v_Total, Value(1.0)))), S_336, Mod(v_I, Value(2.0)), S_336, v_DamageKey, S_336, Get(GetIndex(v_Faces, v_I), K_Front), S_336, Get(GetIndex(v_Faces, v_I), K_Rear), S_46});
Value v_Unique = (((Truthy(v_Bake) || Gt(Get(v_Damage, K_GlassLoss), Value(0.0))) || Has(MakeObject({{K_Boxcar, Value(1.0)}, {K_TankCar, Value(1.0)}, {K_OpenHopper, Value(1.0)}, {K_ContainerFlat, Value(1.0)}}), GetIndex((*v_Types), v_I))) ? Value(Concat({S_46, v_Alike, S_336, v_I, S_46})) : Value(v_Alike));
if (!Truthy(GetIndex(Get(v_Train, K_Surfaces), Concat({S_46, v_Unique, S_337})))) {
{
Value t459_ = F_BakeCar(Value(), {v_B, v_Damage, v_Bake, GetIndex(v_Faces, v_I), CallMethod(v_S, K_Branch, {Concat({S_338, v_Unique, S_46})})});
Value v_Solid = Get(t459_, K_Solid);
Value v_Glass = Get(t459_, K_Glass);
SetIndex(P3{Get(v_Train, K_Surfaces), Concat({S_46, v_Unique, S_337}), v_Solid});
SetIndex(P3{Get(v_Train, K_Surfaces), Concat({S_46, v_Unique, S_339}), v_Glass});
}
}
Value v_Gear = CallMethod(Get(v_B, K_RunningGear), K_map, {MakeFn([=](const Value& Self_, Args A_) mutable -> Value {
Value v_Entry = A_[0];
Value v_Name = (Truthy(Get(v_Entry, K_Custom)) ? Value(Get(v_Entry, K_Name)) : Value(([&]() -> Value { Value l_ = Get(v_Override, K_Bogie); if (!IsNullish(l_)) return l_; return Get(v_Entry, K_Name); }())));
Value v_Key = (Truthy(Get(v_Entry, K_Custom)) ? Value(Concat({S_46, v_Name, S_336, v_I, S_46})) : Value(Concat({S_46, v_Name, S_336, v_DamageKey, S_46})));
if (!Truthy(GetIndex(Get(v_Train, K_Bogies), v_Key))) {
{
if (Truthy(Get(v_Entry, K_Custom))) {
{
Value t460_ = Get(v_Entry, K_Custom);
Value v_Chassis = Get(t460_, K_Chassis);
Value v_WheelSet = Get(t460_, K_WheelSet);
Value v_AxlePositions = Get(t460_, K_AxlePositions);
Value v_WheelRadius = Get(t460_, K_WheelRadius);
{
Value t461_ = Iter(MakeArray({v_Chassis, v_WheelSet, GetQ(Get(Get(v_Entry, K_Custom), K_Gear), K_SideRod), GetQ(Get(Get(v_Entry, K_Custom), K_Gear), K_MainRod), GetQ(Get(Get(v_Entry, K_Custom), K_Gear), K_Crosshead)}));
for (size_t t462_ = 0u; t462_ < Length(t461_); ++t462_) {
Value v_Surface = ElementAt(t461_, t462_);
F_StainSurface(Value(), {([&]() -> Value { Value l_ = v_Surface; if (!IsNullish(l_)) return l_; return Null(); }()), Get(v_Damage, K_Soot), Get(v_Damage, K_Rust)});
}
}
SetIndex(P3{Get(v_Train, K_Bogies), v_Key, MakeObject({{K_Chassis, v_Chassis}, {K_WheelSet, v_WheelSet}, {K_AxlePositions, v_AxlePositions}, {K_WheelRadius, v_WheelRadius}})});
}
} else {
SetIndex(P3{Get(v_Train, K_Bogies), v_Key, F_ConstructBogie(Value(), {v_Name, Get(v_Damage, K_Rust), Get(v_Damage, K_Soot)})});
}
}
}
Value v_Shift = NewTyped(TypedKind::Float64, {Value(5.0)});
Value v_Yaw = Value(0.0);
if (Truthy(v_Bake)) {
{
CallMethod(v_Bake, K_Displace, {Get(v_Entry, K_X), Get(v_B, K_SillY), Value(0.0), v_Shift, Value(false)});
Value v_Ahead = NewTyped(TypedKind::Float64, {Value(5.0)});
CallMethod(v_Bake, K_Displace, {Add(Get(v_Entry, K_X), Value(0.8)), Get(v_B, K_SillY), Value(0.0), v_Ahead, Value(false)});
(v_Yaw = Neg(Math_atan2({Sub(GetIndex(v_Ahead, Value(2.0)), GetIndex(v_Shift, Value(2.0))), Sub(Add(Value(0.8), GetIndex(v_Ahead, Value(0.0))), GetIndex(v_Shift, Value(0.0)))})));
}
}
return MakeObject({{K_X, Get(v_Entry, K_X)}, {K_Key, v_Key}, {K_Shift, MakeArray({GetIndex(v_Shift, Value(0.0)), Mul(GetIndex(v_Shift, Value(1.0)), Value(0.4)), GetIndex(v_Shift, Value(2.0))})}, {K_Yaw, Math_max({Neg(Value(0.4)), Math_min({Value(0.4), v_Yaw})})}, {K_Gear, ([&]() -> Value { Value l_ = GetQ(Get(v_Entry, K_Custom), K_Gear); if (!IsNullish(l_)) return l_; return Null(); }())}});
return Value();
})});
Value v_FaceKeys = MakeObject({{K_Front, Concat({S_46, Get(GetIndex(v_Faces, v_I), K_Front), S_336, v_DamageKey, S_46})}, {K_Rear, Concat({S_46, Get(GetIndex(v_Faces, v_I), K_Rear), S_336, v_DamageKey, S_46})}});
{
Value t463_ = Iter(MakeArray({MakeArray({Get(v_FaceKeys, K_Front), Get(GetIndex(v_Faces, v_I), K_Front)}), MakeArray({Get(v_FaceKeys, K_Rear), Get(GetIndex(v_Faces, v_I), K_Rear)})}));
for (size_t t464_ = 0u; t464_ < Length(t463_); ++t464_) {
Value t465_ = ElementAt(t463_, t464_);
Value v_Key = GetIndex(t465_, Value(0.0));
Value v_Name = GetIndex(t465_, Value(1.0));
if (!Truthy(GetIndex(Get(v_Train, K_Couplings), v_Key))) {
SetIndex(P3{Get(v_Train, K_Couplings), v_Key, F_ConstructCoupling(Value(), {v_Name, Get(v_Damage, K_Rust), Get(v_Damage, K_Soot)})});
}
}
}
Value v_Following = GetIndex(v_Blueprints, Add(v_I, Value(1.0)));
Value v_Gangway = Null();
if ((((Truthy(v_Following) && !SEq(Get(Get(v_B, K_Gangway), K_Name), S_66)) && !SEq(Get(Get(v_Following, K_Gangway), K_Name), S_66)) && !Truthy(Get(v_Damage, K_SeveredGangways)))) {
{
(v_Gangway = Concat({S_340, v_I, S_46}));
Value v_Name = ((SEq(Get(Get(v_B, K_Gangway), K_Name), S_169) && SEq(Get(Get(v_Following, K_Gangway), K_Name), S_169)) ? Value(S_169) : Value(S_82));
Value v_Built = F_ConstructGangway(Value(), {v_Name, Math_min({Get(Get(v_B, K_Gangway), K_Width), Get(Get(v_Following, K_Gangway), K_Width)}), Math_max({Get(Get(v_B, K_Gangway), K_FloorY), Get(Get(v_Following, K_Gangway), K_FloorY)}), Math_min({Get(Get(v_B, K_Gangway), K_RoofY), Get(Get(v_Following, K_Gangway), K_RoofY)}), Get(v_Damage, K_Rust), Get(v_Damage, K_Soot)});
if (Truthy(v_Built)) {
SetIndex(P3{Get(v_Train, K_Surfaces), v_Gangway, v_Built});
}
}
}
Value v_Texts = MakeObject({{K_Operator, Get(v_Livery, K_Operator)}, {K_Number, Concat({S_46, Add(Add(v_Digits, Value(1000.0)), v_I), S_46})}, {K_Symbol, Concat({S_46, Get(v_Livery, K_SymbolIndex), S_46})}, {K_Class, Get(v_Livery, K_ClassName)}, {K_Vehicle, Concat({S_46, v_VehicleNumber, S_341, CallMethod(MethodCall{Str(ToStr(Add(v_I, Value(1.0)))), K_padStart, {Value(2.0), S_50}}), S_46})}});
Value v_Places2 = CallMethod(Get(v_B, K_Lettering), K_map, {MakeFn([=](const Value& Self_, Args A_) mutable -> Value {
Value v_Place = A_[0];
return (MakeObject({{K_Place, v_Place}, {K_Entry, Call(v_Register, Value(), {GetIndex(v_Texts, Get(v_Place, K_Category)), Get(v_Place, K_Category)})}}));
return Value();
})});
CallMethod(Get(v_Train, K_Cars), K_push, {MakeObject({{K_Type, GetIndex((*v_Types), v_I)}, {K_Label, Get(v_B, K_Label)}, {K_Length, Get(v_B, K_Length)}, {K_HalfWidth, Get(v_B, K_HalfWidth)}, {K_SillY, Get(v_B, K_SillY)}, {K_RoofY, Get(v_B, K_RoofY)}, {K_Surface, Concat({S_46, v_Unique, S_337})}, {K_Glazing, Concat({S_46, v_Unique, S_339})}, {K_Lettering, F_ConstructLettering(Value(), {v_B, v_Places2, v_Bake})}, {K_AnchorX, Get(v_B, K_AnchorX)}, {K_RunningGear, v_Gear}, {K_Couplings, v_FaceKeys}, {K_CouplingShift, MakeObject({{K_Front, F_ReadShift(Value(), {v_Bake, Div(Get(v_B, K_Length), Value(2.0)), Get(v_B, K_SillY)})}, {K_Rear, F_ReadShift(Value(), {v_Bake, Div(Neg(Get(v_B, K_Length)), Value(2.0)), Get(v_B, K_SillY)})}})}, {K_Gangway, v_Gangway}, {K_GangwayReach, (Truthy(v_Following) ? Value(Mul(Get(GetIndex(g_CouplingDefinitions, Get(GetIndex(v_Faces, v_I), K_Rear)), K_Reach), Value(2.0))) : Value(Value(0.0)))}, {K_Stance, Null()}, {K_Damage, v_DamageKey}, {K_Bogie, ([&]() -> Value { Value l_ = ([&]() -> Value { Value l_ = Get(v_Override, K_Bogie); if (!IsNullish(l_)) return l_; return GetQ(GetIndex(Get(v_B, K_RunningGear), Value(0.0)), K_Name); }()); if (!IsNullish(l_)) return l_; return S_342; }())}, {K_Coupling, Get(GetIndex(v_Faces, v_I), K_Rear)}, {K_WireContact, Get(v_B, K_WireContact)}, {K_Band, F_ResolveBand(Value(), {v_B})}, {K_Pattern, ([&]() -> Value { Value l_ = Get(v_B, K_LiveryPattern); if (!IsNullish(l_)) return l_; return Null(); }())}, {K_Struck, F_ReadStrike(Value(), {v_Loads})}})});
Value v_Reach = Get(GetIndex(g_CouplingDefinitions, Get(GetIndex(v_Faces, v_I), K_Front)), K_Reach);
Value v_Before = GetIndex(v_Blueprints, Sub(v_I, Value(1.0)));
CallMethod(Get(v_Train, K_Spacing), K_push, {(Truthy(v_Before) ? Value(Add(Add(Add(Div(Get(v_Before, K_Length), Value(2.0)), Get(GetIndex(g_CouplingDefinitions, Get(GetIndex(v_Faces, Sub(v_I, Value(1.0))), K_Rear)), K_Reach)), v_Reach), Div(Get(v_B, K_Length), Value(2.0)))) : Value(Value(0.0)))});
CallQ(v_Report, Value(), {Add(v_I, Value(1.0)), v_Total});
return Value();
})});
Set(P2{v_Train, Add(P2{CallMethod(Get(v_Train, K_Spacing), K_reduce, {MakeFn([=](const Value& Self_, Args A_) mutable -> Value {
Value v_A = A_[0];
Value v_B = A_[1];
return Add(v_A, v_B);
return Value();
}), Value(0.0)}), Div((Add(Get(GetIndex(v_Blueprints, Value(0.0)), K_Length), Get(GetIndex(v_Blueprints, Sub(v_Total, Value(1.0))), K_Length))), Value(2.0))})}, K_TotalLength);
Value v_Stance = (SEq(Get(v_Request, K_Stance), S_343) ? Value(Get(GetIndex(g_DamageDefinitions, Get(v_Request, K_Damage)), K_Stance)) : Value(Get(v_Request, K_Stance)));
Value v_Bodies = CallMethod(v_Blueprints, K_map, {MakeFn([=](const Value& Self_, Args A_) mutable -> Value {
Value v_B = A_[0];
Value v_I = A_[1];
return (MakeObject({{K_Length, Get(v_B, K_Length)}, {K_Pitch, GetIndex(Get(v_Train, K_Spacing), v_I)}, {K_HalfWidth, Get(v_B, K_HalfWidth)}, {K_SillY, Get(v_B, K_SillY)}, {K_RoofY, Get(v_B, K_RoofY)}, {K_BogieCount, Get(Get(v_B, K_RunningGear), K_length)}}));
return Value();
})});
CallMethod(MethodCall{F_SettleWreck(Value(), {v_Bodies, v_Stance, Get(v_Request, K_Severity), Get(v_Request, K_Ground), CallMethod(v_S, K_Branch, {S_344})}), K_forEach, {MakeFn([=](const Value& Self_, Args A_) mutable -> Value {
Value v_Pose = A_[0];
Value v_I = A_[1];
return Set(GetIndex(Get(v_Train, K_Cars), v_I), K_Stance, v_Pose);
return Value();
})}});
{
Value t466_ = Iter(Get(v_Train, K_Cars));
for (size_t t467_ = 0u; t467_ < Length(t466_); ++t467_) {
Value v_Car = ElementAt(t466_, t467_);
{
([&]() -> Value { Value o_ = v_Train; Value r_ = Add(P2{Get(o_, K_TriangleCount), Div((Add(Get(Get(GetIndex(Get(v_Train, K_Surfaces), Get(v_Car, K_Surface)), K_Index), K_length), Get(Get(GetIndex(Get(v_Train, K_Surfaces), Get(v_Car, K_Glazing)), K_Index), K_length))), Value(3.0))}); Set(o_, K_TriangleCount, r_); return r_; }());
{
Value t468_ = Iter(Get(v_Car, K_RunningGear));
for (size_t t469_ = 0u; t469_ < Length(t468_); ++t469_) {
Value v_Entry = ElementAt(t468_, t469_);
{
Value v_Bogie = GetIndex(Get(v_Train, K_Bogies), Get(v_Entry, K_Key));
([&]() -> Value { Value o_ = v_Train; Value r_ = Add(P2{Get(o_, K_TriangleCount), Div((Add((([&]() -> Value { Value l_ = GetQ(GetQ(Get(v_Bogie, K_Chassis), K_Index), K_length); if (!IsNullish(l_)) return l_; return Value(0.0); }())), Mul(Get(Get(Get(v_Bogie, K_WheelSet), K_Index), K_length), Get(Get(v_Bogie, K_AxlePositions), K_length)))), Value(3.0))}); Set(o_, K_TriangleCount, r_); return r_; }());
}
}
}
}
}
}
return v_Train;
return Value();
}

static Value F_ReadStrike(const Value& This, Args A_)
{
Value v_Loads = A_[0];
Value v_Main = ([&]() -> Value { Value l_ = CallMethod(v_Loads, K_find, {MakeFn([=](const Value& Self_, Args A_) mutable -> Value {
Value v_Load = A_[0];
return ([&]() -> Value { Value l_ = Value(!SEq(Get(v_Load, K_Case), S_0)); if (!Truthy(l_)) return l_; return Value(!SEq(Get(v_Load, K_Case), S_3)); }());
return Value();
})}); if (!IsNullish(l_)) return l_; return GetIndex(v_Loads, Value(0.0)); }());
if ((!Truthy(v_Main) || Le(Get(v_Main, K_Severity), Value(0.01)))) {
return Null();
}
Value v_Sideways = ([&]() -> Value { Value l_ = ([&]() -> Value { Value l_ = ([&]() -> Value { Value l_ = Value(SEq(Get(v_Main, K_Case), S_2)); if (Truthy(l_)) return l_; return Value(SEq(Get(v_Main, K_Case), S_7)); }()); if (Truthy(l_)) return l_; return Value(SEq(Get(v_Main, K_Case), S_8)); }()); if (Truthy(l_)) return l_; return Value(SEq(Get(v_Main, K_Case), S_6)); }());
return MakeObject({{K_X, Get(v_Main, K_LocusX)}, {K_Side, (Truthy(v_Sideways) ? Value((Truthy(Get(v_Main, K_Mirrored)) ? Value(Neg(Value(1.0))) : Value(Value(1.0)))) : Value(Value(0.0)))}});
return Value();
}

static Value F_ReadShift(const Value& This, Args A_)
{
Value v_Bake = A_[0];
Value v_X = A_[1];
Value v_Y = A_[2];
Value v_Out = NewTyped(TypedKind::Float64, {Value(5.0)});
CallMethodQ(v_Bake, K_Displace, {v_X, v_Y, Value(0.0), v_Out, Value(false)});
return MakeArray({GetIndex(v_Out, Value(0.0)), Mul(GetIndex(v_Out, Value(1.0)), Value(0.5)), GetIndex(v_Out, Value(2.0))});
return Value();
}

static Value F_ResolveBand(const Value& This, Args A_)
{
Value v_B = A_[0];
Value v_Panes = CallMethod(Get(GetIndex(Get(v_B, K_Hulls), Value(0.0)), K_Apertures), K_filter, {MakeFn([=](const Value& Self_, Args A_) mutable -> Value {
Value v_A = A_[0];
return ([&]() -> Value { Value l_ = ([&]() -> Value { Value l_ = ([&]() -> Value { Value l_ = Value(SEq(Get(v_A, K_Plane), S_36)); if (!Truthy(l_)) return l_; return Value(SEq(Get(v_A, K_Pane), S_39)); }()); if (!Truthy(l_)) return l_; return Value(Gt(Get(v_A, K_HalfU), Value(0.2))); }()); if (!Truthy(l_)) return l_; return Value(Lt(Get(v_A, K_V), Sub(Get(v_B, K_RoofY), Value(0.9)))); }());
return Value();
})});
if (!Truthy(Get(v_Panes, K_length))) {
return MakeArray({Add(Get(v_B, K_SillY), Mul((Sub(Get(v_B, K_RoofY), Get(v_B, K_SillY))), Value(0.36))), Add(Get(v_B, K_SillY), Mul((Sub(Get(v_B, K_RoofY), Get(v_B, K_SillY))), Value(0.64)))});
}
Value v_Lowest = Math_min(SpreadList({{CallMethod(v_Panes, K_map, {MakeFn([=](const Value& Self_, Args A_) mutable -> Value {
Value v_A = A_[0];
return Sub(Get(v_A, K_V), Get(v_A, K_HalfV));
return Value();
})}), true}}));
Value v_Row = CallMethod(v_Panes, K_filter, {MakeFn([=](const Value& Self_, Args A_) mutable -> Value {
Value v_A = A_[0];
return Value(Lt(Sub(Get(v_A, K_V), Get(v_A, K_HalfV)), Add(v_Lowest, Value(0.6))));
return Value();
})});
return MakeArray({Sub(v_Lowest, Value(0.09)), Add(P2{Math_max(SpreadList({{CallMethod(v_Row, K_map, {MakeFn([=](const Value& Self_, Args A_) mutable -> Value {
Value v_A = A_[0];
return Add(Add(Get(v_A, K_V), Get(v_A, K_HalfV)), (([&]() -> Value { Value l_ = Get(v_A, K_Arch); if (!IsNullish(l_)) return l_; return Value(0.0); }())));
return Value();
})}), true}})), Value(0.09)})});
return Value();
}

static Value F_StainSurface(const Value& This, Args A_)
{
Value v_Surface = A_[0];
Value v_Soot = A_[1];
Value v_Rust = A_[2];
if (!Truthy(v_Surface)) {
return Value();
}
{
Value v_I = Value(0.0);
for (; Lt(v_I, Get(Get(v_Surface, K_Damage), K_length)); (v_I = Add(P2{v_I, Value(4.0)}))) {
{
SetIndex(P3{Get(v_Surface, K_Damage), Add(v_I, Value(1.0)), Mul(v_Soot, Value(255.0))});
SetIndex(P3{Get(v_Surface, K_Damage), Add(v_I, Value(2.0)), Mul(v_Rust, Value(255.0))});
}
}
}
return Value();
}

static Value F_ResizeConsist(const Value& This, Args A_)
{
Value v_Types = A_[0];
Value v_Count = A_[1];
if (Ge(v_Count, Get(v_Types, K_length))) {
{
Value v_Middle = (Gt(Get(v_Types, K_length), Value(2.0)) ? Value(GetIndex(P2{v_Types, Math_floor({Div(Get(v_Types, K_length), Value(2.0))})})) : Value(GetIndex(v_Types, Sub(Get(v_Types, K_length), Value(1.0)))));
Value v_Last = GetIndex(v_Types, Sub(Get(v_Types, K_length), Value(1.0)));
return (Gt(Get(v_Types, K_length), Value(1.0)) ? Value(MakeArray(SpreadList({{CallMethod(v_Types, K_slice, {Value(0.0), Neg(Value(1.0))}), true}, {Array_from({MakeObject({{K_length, Sub(v_Count, Get(v_Types, K_length))}}), MakeFn([=](const Value& Self_, Args A_) mutable -> Value {
return v_Middle;
return Value();
})}), true}, {v_Last, false}}))) : Value(Array_from({MakeObject({{K_length, v_Count}}), MakeFn([=](const Value& Self_, Args A_) mutable -> Value {
return GetIndex(v_Types, Value(0.0));
return Value();
})})));
}
}
if (Le(v_Count, Value(1.0))) {
return MakeArray({GetIndex(v_Types, Value(0.0))});
}
return MakeArray(SpreadList({{CallMethod(v_Types, K_slice, {Value(0.0), Sub(v_Count, Value(1.0))}), true}, {GetIndex(v_Types, Sub(Get(v_Types, K_length), Value(1.0))), false}}));
return Value();
}

static Value F_FingerprintTrain(const Value& This, Args A_)
{
Value v_Train = A_[0];
Box v_H = NewBox(Value(2166136261.0));
Value v_Mix = MakeFn([=](const Value& Self_, Args A_) mutable -> Value {
Value v_Bytes = A_[0];
{
Value v_I = Value(0.0);
for (; Lt(v_I, Get(v_Bytes, K_length)); PostAdd(v_I, 1.0)) {
((*v_H) = Math_imul({BitXor((*v_H), GetIndex(v_Bytes, v_I)), Value(16777619.0)}));
}
}
return Value();
});
Value v_Absorb = MakeFn([=](const Value& Self_, Args A_) mutable -> Value {
Value v_Surface = A_[0];
if (!Truthy(v_Surface)) {
return Value();
}
{
Value t470_ = Iter(MakeArray({Get(v_Surface, K_Position), Get(v_Surface, K_Normal), Get(v_Surface, K_Tint), Get(v_Surface, K_Finishing), Get(v_Surface, K_Damage), Get(v_Surface, K_Index)}));
for (size_t t471_ = 0u; t471_ < Length(t470_); ++t471_) {
Value v_Channel = ElementAt(t470_, t471_);
Call(v_Mix, Value(), {NewTyped(TypedKind::Uint8, {Get(v_Channel, K_buffer), Get(v_Channel, K_byteOffset), Get(v_Channel, K_byteLength)})});
}
}
return Value();
});
CallMethod(MethodCall{Object_values({Get(v_Train, K_Surfaces)}), K_forEach, {v_Absorb}});
CallMethod(MethodCall{Object_values({Get(v_Train, K_Bogies)}), K_forEach, {MakeFn([=](const Value& Self_, Args A_) mutable -> Value {
Value v_Bogie = A_[0];
Call(v_Absorb, Value(), {Get(v_Bogie, K_Chassis)});
Call(v_Absorb, Value(), {Get(v_Bogie, K_WheelSet)});
return Value();
})}});
Call(v_Mix, Value(), {TextEncode(JSON_stringify({MakeArray({Get(v_Train, K_Livery), Get(v_Train, K_VehicleNumber), CallMethod(Get(v_Train, K_Cars), K_map, {MakeFn([=](const Value& Self_, Args A_) mutable -> Value {
Value v_Car = A_[0];
return MakeArray({Get(v_Car, K_Type), Get(v_Car, K_Stance)});
return Value();
})})})}))});
return CallMethod(MethodCall{CallMethod((UShr((*v_H), Value(0.0))), K_toString, {Value(16.0)}), K_padStart, {Value(8.0), S_50}});
return Value();
}

//------------------------------------------------------------------------------------------------------------------------
//                                                 MODULE INITIALISATION
//------------------------------------------------------------------------------------------------------------------------

static void InitialiseModule()
{
g_Exports_ = NewObject();
g_PlaceAt = MakeFn(F_PlaceAt);
g_StackPlacement = MakeFn(F_StackPlacement);
g_Crossing = MakeFn(F_Crossing);
g_TriangulateRings = MakeFn(F_TriangulateRings);
g_RoundedPath = MakeFn(F_RoundedPath);
g_FilletOutline = MakeFn(F_FilletOutline);
g_BothSides = MakeFn(F_BothSides);
g_SideCasting = MakeFn(F_SideCasting);
g_Strap = MakeFn(F_Strap);
g_LeafSpring = MakeFn(F_LeafSpring);
g_CoilNest = MakeFn(F_CoilNest);
g_Damper = MakeFn(F_Damper);
g_BearingCap = MakeFn(F_BearingCap);
g_JournalBox = MakeFn(F_JournalBox);
g_rotateLid = MakeFn(F_rotateLid);
g_BrakeBlocks = MakeFn(F_BrakeBlocks);
g_TractionMotors = MakeFn(F_TractionMotors);
g_Transom = MakeFn(F_Transom);
g_AirSpring = MakeFn(F_AirSpring);
g_SandPipes = MakeFn(F_SandPipes);
g_ConstructWheelSet = MakeFn(F_ConstructWheelSet);
g_ConstructEqualizer = MakeFn(F_ConstructEqualizer);
g_ConstructBogie = MakeFn(F_ConstructBogie);
g_ConstructUnderframe = MakeFn(F_ConstructUnderframe);
g_ConstructSteps = MakeFn(F_ConstructSteps);
g_Handrail = MakeFn(F_Handrail);
g_VerticalGrab = MakeFn(F_VerticalGrab);
g_RivetRow = MakeFn(F_RivetRow);
g_Lamp = MakeFn(F_Lamp);
g_SurfaceLamp = MakeFn(F_SurfaceLamp);
g_LouvreBank = MakeFn(F_LouvreBank);
g_Insulator = MakeFn(F_Insulator);
g_ConstructPantograph = MakeFn(F_ConstructPantograph);
g_ConstructTrolleyPole = MakeFn(F_ConstructTrolleyPole);
g_RoofUnit = MakeFn(F_RoofUnit);
g_FanGrille = MakeFn(F_FanGrille);
g_TorpedoVents = MakeFn(F_TorpedoVents);
g_ConstructInterior = MakeFn(F_ConstructInterior);
g_FillWindows = MakeFn(F_FillWindows);
g_PassengerBody = MakeFn(F_PassengerBody);
g_FitCab = MakeFn(F_FitCab);
g_ScrambleSeed = MakeFn(F_ScrambleSeed);
g_HashLabel = MakeFn(F_HashLabel);
g_LatticeHash = MakeFn(F_LatticeHash);
g_SmoothNoise3 = MakeFn(F_SmoothNoise3);
g_ResolveVehicleNumber = MakeFn(F_ResolveVehicleNumber);
g_ResolveSteamDesign = MakeFn(F_ResolveSteamDesign);
g_ConstructSpokedWheelSet = MakeFn(F_ConstructSpokedWheelSet);
g_RodEye = MakeFn(F_RodEye);
g_ConstructDriverGear = MakeFn(F_ConstructDriverGear);
g_ConstructSmallTruck = MakeFn(F_ConstructSmallTruck);
g_Heap = MakeFn(F_Heap);
g_SteamLocomotive = MakeFn(F_SteamLocomotive);
g_SteamTender = MakeFn(F_SteamTender);
g_Ladder = MakeFn(F_Ladder);
g_CentreSill = MakeFn(F_CentreSill);
g_HandBrake = MakeFn(F_HandBrake);
g_WagonShell = MakeFn(F_WagonShell);
g_RoofFans = MakeFn(F_RoofFans);
g_CabUnitDiesel = MakeFn(F_CabUnitDiesel);
g_HoodDiesel = MakeFn(F_HoodDiesel);
g_ElectricLocomotive = MakeFn(F_ElectricLocomotive);
g_ColourFromHsl = MakeFn(F_ColourFromHsl);
g_ConstructBaseLivery = MakeFn(F_ConstructBaseLivery);
g_ConstructLivery = MakeFn(F_ConstructLivery);
g_ConstructSection = MakeFn(F_ConstructSection);
g_ArcAtHeight = MakeFn(F_ArcAtHeight);
g_ArcAtRoofWidth = MakeFn(F_ArcAtRoofWidth);
g_SampleSection = MakeFn(F_SampleSection);
g_HalfWidthAt = MakeFn(F_HalfWidthAt);
g_MonotoneRead = MakeFn(F_MonotoneRead);
g_ConstructEndRows = MakeFn(F_ConstructEndRows);
g_ResolveSeat = MakeFn(F_ResolveSeat);
g_PreWarGenes = MakeFn(F_PreWarGenes);
g_PostWarGenes = MakeFn(F_PostWarGenes);
g_ModernGenes = MakeFn(F_ModernGenes);
g_TramGenes = MakeFn(F_TramGenes);
g_StandardOptions = MakeFn(F_StandardOptions);
g_RowOfRivets = MakeFn(F_RowOfRivets);
g_Design = MakeFn(F_Design);
g_SteamCoupling = MakeFn(F_SteamCoupling);
g_ResolveConsist = MakeFn(F_ResolveConsist);
g_CubicWeights = MakeFn(F_CubicWeights);
g_SquareParameter = MakeFn(F_SquareParameter);
g_RuptureRaggedness = MakeFn(F_RuptureRaggedness);
g_GroundHeight = MakeFn(F_GroundHeight);
g_SettleSection = MakeFn(F_SettleSection);
g_DescendRoll = MakeFn(F_DescendRoll);
g_SettleWreck = MakeFn(F_SettleWreck);
g_Hose = MakeFn(F_Hose);
g_ConstructCoupling = MakeFn(F_ConstructCoupling);
g_ConstructCouplingFixture = MakeFn(F_ConstructCouplingFixture);
g_ConstructGangway = MakeFn(F_ConstructGangway);
g_ApertureDistance = MakeFn(F_ApertureDistance);
g_ReliefHeight = MakeFn(F_ReliefHeight);
g_CollectLines = MakeFn(F_CollectLines);
g_EdgeLines = MakeFn(F_EdgeLines);
g_ConstructHull = MakeFn(F_ConstructHull);
g_ConstructLettering = MakeFn(F_ConstructLettering);
g_BakeCar = MakeFn(F_BakeCar);
g_HangLooseCables = MakeFn(F_HangLooseCables);
g_ConstructTrain = MakeFn(F_ConstructTrain);
g_ReadStrike = MakeFn(F_ReadStrike);
g_ReadShift = MakeFn(F_ReadShift);
g_ResolveBand = MakeFn(F_ResolveBand);
g_StainSurface = MakeFn(F_StainSurface);
g_ResizeConsist = MakeFn(F_ResizeConsist);
g_FingerprintTrain = MakeFn(F_FingerprintTrain);
g_CrashFieldHeader = MakeObject({{K_LongCount, Value(104.0)}, {K_RingCount, Value(144.0)}, {K_Span, Value(9.0)}, {K_HalfWidth, Value(1.45)}, {K_HalfHeight, Value(1.5)}, {K_FrameCount, Value(3.0)}, {K_Cases, MakeArray({MakeObject({{K_Name, S_0}, {K_Extend, S_1}}), MakeObject({{K_Name, S_2}, {K_Extend, S_1}}), MakeObject({{K_Name, S_3}, {K_Extend, S_4}}), MakeObject({{K_Name, S_5}, {K_Extend, S_1}}), MakeObject({{K_Name, S_6}, {K_Extend, S_1}}), MakeObject({{K_Name, S_7}, {K_Extend, S_1}}), MakeObject({{K_Name, S_8}, {K_Extend, S_1}})})}});
g_Metal = MakeFn([=](const Value& Self_, Args A_) mutable -> Value {
Value v_R = A_[0];
Value v_G = A_[1];
Value v_B = A_[2];
Value v_Roughness = A_[3];
Value v_Metalness = A_[4];
Value v_Occlusion = A_[5];
if (IsUndef(v_Occlusion)) v_Occlusion = Value(1.0);
return (MakeObject({{K_Colour, MakeArray({v_R, v_G, v_B})}, {K_Roughness, v_Roughness}, {K_Metalness, v_Metalness}, {K_Occlusion, v_Occlusion}}));
return Value();
});
g_Matte = MakeFn([=](const Value& Self_, Args A_) mutable -> Value {
Value v_R = A_[0];
Value v_G = A_[1];
Value v_B = A_[2];
Value v_Roughness = A_[3];
Value v_Occlusion = A_[4];
if (IsUndef(v_Occlusion)) v_Occlusion = Value(1.0);
return (MakeObject({{K_Colour, MakeArray({v_R, v_G, v_B})}, {K_Roughness, v_Roughness}, {K_Metalness, Value(0.0)}, {K_Occlusion, v_Occlusion}}));
return Value();
});
g_Finishes = MakeObject({{K_Paint, MakeObject({{K_Colour, MakeArray({Value(0.6), Value(0.6), Value(0.6)})}, {K_Roughness, Value(0.34)}, {K_Metalness, Value(0.0)}, {K_Livery, Value(1.0)}})}, {K_Glass, MakeObject({{K_Colour, MakeArray({Value(0.05), Value(0.07), Value(0.08)})}, {K_Roughness, Value(0.04)}, {K_Metalness, Value(0.0)}})}, {K_Underbody, Call(g_Matte, Value(), {Value(0.17), Value(0.165), Value(0.16), Value(0.86), Value(0.5)})}, {K_PaintedSteel, Call(g_Matte, Value(), {Value(0.21), Value(0.215), Value(0.22), Value(0.5), Value(0.85)})}, {K_BlackEnamel, Call(g_Matte, Value(), {Value(0.075), Value(0.075), Value(0.08), Value(0.38)})}, {K_SmokeboxBlack, Call(g_Metal, Value(), {Value(0.13), Value(0.128), Value(0.125), Value(0.68), Value(0.35)})}, {K_CastSteel, Call(g_Metal, Value(), {Value(0.24), Value(0.22), Value(0.205), Value(0.66), Value(0.55), Value(0.8)})}, {K_TruckPaint, Call(g_Metal, Value(), {Value(0.27), Value(0.27), Value(0.275), Value(0.6), Value(0.25), Value(0.82)})}, {K_DarkSteel, Call(g_Metal, Value(), {Value(0.17), Value(0.165), Value(0.16), Value(0.55), Value(0.65), Value(0.85)})}, {K_WheelTread, Call(g_Metal, Value(), {Value(0.72), Value(0.72), Value(0.73), Value(0.2), Value(1.0)})}, {K_WheelBody, Call(g_Metal, Value(), {Value(0.3), Value(0.245), Value(0.21), Value(0.72), Value(0.5), Value(0.85)})}, {K_WheelWhite, Call(g_Matte, Value(), {Value(0.82), Value(0.8), Value(0.76), Value(0.55)})}, {K_Rubber, Call(g_Matte, Value(), {Value(0.05), Value(0.05), Value(0.053), Value(0.78)})}, {K_Chrome, Call(g_Metal, Value(), {Value(0.86), Value(0.86), Value(0.88), Value(0.1), Value(1.0)})}, {K_Brass, Call(g_Metal, Value(), {Value(0.82), Value(0.62), Value(0.3), Value(0.24), Value(1.0)})}, {K_Copper, Call(g_Metal, Value(), {Value(0.78), Value(0.45), Value(0.32), Value(0.3), Value(1.0)})}, {K_Stainless, Call(g_Metal, Value(), {Value(0.76), Value(0.77), Value(0.78), Value(0.26), Value(1.0)})}, {K_Aluminium, Call(g_Metal, Value(), {Value(0.7), Value(0.71), Value(0.72), Value(0.4), Value(0.95)})}, {K_Galvanised, Call(g_Metal, Value(), {Value(0.6), Value(0.61), Value(0.61), Value(0.5), Value(0.8)})}, {K_Ceramic, Call(g_Matte, Value(), {Value(0.36), Value(0.17), Value(0.1), Value(0.16)})}, {K_CeramicGrey, Call(g_Matte, Value(), {Value(0.6), Value(0.61), Value(0.6), Value(0.2)})}, {K_RoofEquipment, Call(g_Matte, Value(), {Value(0.5), Value(0.51), Value(0.52), Value(0.62)})}, {K_Grille, Call(g_Metal, Value(), {Value(0.1), Value(0.1), Value(0.105), Value(0.7), Value(0.4), Value(0.6)})}, {K_Cable, Call(g_Matte, Value(), {Value(0.07), Value(0.07), Value(0.075), Value(0.6)})}, {K_SafetyYellow, Call(g_Matte, Value(), {Value(0.95), Value(0.72), Value(0.06), Value(0.45)})}, {K_SignalRed, Call(g_Matte, Value(), {Value(0.6), Value(0.1), Value(0.08), Value(0.45)})}, {K_WarmWhite, Call(g_Matte, Value(), {Value(0.93), Value(0.9), Value(0.82), Value(0.5)})}, {K_Timber, Call(g_Matte, Value(), {Value(0.44), Value(0.27), Value(0.15), Value(0.6)})}, {K_TimberDark, Call(g_Matte, Value(), {Value(0.27), Value(0.15), Value(0.085), Value(0.42)})}, {K_Coal, Call(g_Metal, Value(), {Value(0.045), Value(0.045), Value(0.05), Value(0.34), Value(0.2)})}, {K_Canvas, Call(g_Matte, Value(), {Value(0.17), Value(0.165), Value(0.16), Value(0.85)})}, {K_Bellows, Call(g_Matte, Value(), {Value(0.1), Value(0.1), Value(0.108), Value(0.74), Value(0.75)})}, {K_InteriorPanel, Call(g_Matte, Value(), {Value(0.8), Value(0.79), Value(0.75), Value(0.55), Value(0.42)})}, {K_InteriorTimber, Call(g_Matte, Value(), {Value(0.45), Value(0.28), Value(0.16), Value(0.45), Value(0.4)})}, {K_InteriorFloor, Call(g_Matte, Value(), {Value(0.3), Value(0.3), Value(0.32), Value(0.6), Value(0.35)})}, {K_LampWhite, MakeObject({{K_Colour, MakeArray({Value(1.0), Value(0.93), Value(0.8)})}, {K_Roughness, Value(0.2)}, {K_Metalness, Value(0.0)}, {K_Luminous, Value(1.0)}})}, {K_LampRed, MakeObject({{K_Colour, MakeArray({Value(1.0), Value(0.06), Value(0.03)})}, {K_Roughness, Value(0.2)}, {K_Metalness, Value(0.0)}, {K_Luminous, Value(0.55)}})}, {K_LampStrip, MakeObject({{K_Colour, MakeArray({Value(1.0), Value(0.94), Value(0.84)})}, {K_Roughness, Value(0.4)}, {K_Metalness, Value(0.0)}, {K_Luminous, Value(0.42)}})}, {K_DisplayAmber, MakeObject({{K_Colour, MakeArray({Value(1.0), Value(0.62), Value(0.1)})}, {K_Roughness, Value(0.4)}, {K_Metalness, Value(0.0)}, {K_Luminous, Value(0.5)}})}, {K_TornSteel, Call(g_Metal, Value(), {Value(0.7), Value(0.69), Value(0.68), Value(0.42), Value(1.0)})}, {K_RibSteel, Call(g_Metal, Value(), {Value(0.36), Value(0.3), Value(0.25), Value(0.7), Value(0.5), Value(0.75)})}, {K_Insulation, Call(g_Matte, Value(), {Value(0.74), Value(0.67), Value(0.53), Value(0.97), Value(0.7)})}, {K_CargoSteel, Call(g_Metal, Value(), {Value(0.42), Value(0.28), Value(0.2), Value(0.75), Value(0.4)})}});
g_SurfaceAccumulator = MakeClass([=](const Value& This, Args A_) mutable -> Value {
Set(This, K_Position, NewTyped(TypedKind::Float32, {Mul(Value(3.0), Value(8192.0))}));
Set(This, K_Normal, NewTyped(TypedKind::Float32, {Mul(Value(3.0), Value(8192.0))}));
Set(This, K_Rest, NewTyped(TypedKind::Float32, {Mul(Value(3.0), Value(8192.0))}));
Set(This, K_Tint, NewTyped(TypedKind::Uint8, {Mul(Value(4.0), Value(8192.0))}));
Set(This, K_Finishing, NewTyped(TypedKind::Uint8, {Mul(Value(4.0), Value(8192.0))}));
Set(This, K_Damage, NewTyped(TypedKind::Uint8, {Mul(Value(4.0), Value(8192.0))}));
Set(This, K_Index, NewTyped(TypedKind::Uint32, {Mul(Value(3.0), Value(16384.0))}));
Set(This, K_VertexCount, Value(0.0));
Set(This, K_IndexCount, Value(0.0));
Set(This, K_Finish, MakeObject({{K_Colour, MakeArray({Value(0.5), Value(0.5), Value(0.5)})}, {K_Roughness, Value(0.6)}, {K_Metalness, Value(0.0)}}));
Set(This, K_Soot, Value(0.0));
Set(This, K_Rust, Value(0.0));
Set(This, K_Active, F_PlaceAt(Value(), {Value(0.0), Value(0.0), Value(0.0)}));
return Value();
}, {
{K_Within, MakeFn([=](const Value& This, Args A_) mutable -> Value {
Value v_Local = A_[0];
Value v_Body = A_[1];
Value v_Enclosing = Get(This, K_Active);
Set(P2{This, F_StackPlacement(Value(), {v_Enclosing, v_Local})}, K_Active);
Call(v_Body, Value(), Args());
Set(This, K_Active, v_Enclosing);
return Value();
})},
{K_Widen, MakeFn([=](const Value& This, Args A_) mutable -> Value {
Value v_Copy = MakeFn([=](const Value& Self_, Args A_) mutable -> Value {
Value v_Source = A_[0];
Value v_Out = New(Get(v_Source, K_constructor), {Mul(Get(v_Source, K_length), Value(2.0))});
CallMethod(v_Out, K_set, {v_Source});
return v_Out;
return Value();
});
Set(P2{This, Call(v_Copy, Value(), {Get(This, K_Position)})}, K_Position);
Set(P2{This, Call(v_Copy, Value(), {Get(This, K_Normal)})}, K_Normal);
Set(P2{This, Call(v_Copy, Value(), {Get(This, K_Rest)})}, K_Rest);
Set(P2{This, Call(v_Copy, Value(), {Get(This, K_Tint)})}, K_Tint);
Set(P2{This, Call(v_Copy, Value(), {Get(This, K_Finishing)})}, K_Finishing);
Set(P2{This, Call(v_Copy, Value(), {Get(This, K_Damage)})}, K_Damage);
return Value();
})},
{K_PlacedVertex, MakeFn([=](const Value& This, Args A_) mutable -> Value {
Value v_Px = A_[0];
Value v_Py = A_[1];
Value v_Pz = A_[2];
Value v_Nx = A_[3];
Value v_Ny = A_[4];
Value v_Nz = A_[5];
Value v_Rx = A_[6];
Value v_Ry = A_[7];
Value v_Rz = A_[8];
Value v_Strain = A_[9];
if (IsUndef(v_Strain)) v_Strain = Value(0.0);
Value v_Edge = A_[10];
if (IsUndef(v_Edge)) v_Edge = Value(0.0);
Value v_I = ([&]() -> Value { Value o_ = This; double old_ = ToNum(Get(o_, K_VertexCount)); Set(o_, K_VertexCount, Value(old_ + 1.0)); return Value(old_); }());
if (Gt(Mul((Add(v_I, Value(1.0))), Value(3.0)), Get(Get(This, K_Position), K_length))) {
CallMethod(This, K_Widen, Args());
}
Value v_K = Mul(v_I, Value(3.0));
SetIndex(P3{Get(This, K_Position), v_K, v_Px});
SetIndex(P3{Get(This, K_Position), Add(v_K, Value(1.0)), v_Py});
SetIndex(P3{Get(This, K_Position), Add(v_K, Value(2.0)), v_Pz});
SetIndex(P3{Get(This, K_Normal), v_K, v_Nx});
SetIndex(P3{Get(This, K_Normal), Add(v_K, Value(1.0)), v_Ny});
SetIndex(P3{Get(This, K_Normal), Add(v_K, Value(2.0)), v_Nz});
SetIndex(P3{Get(This, K_Rest), v_K, v_Rx});
SetIndex(P3{Get(This, K_Rest), Add(v_K, Value(1.0)), v_Ry});
SetIndex(P3{Get(This, K_Rest), Add(v_K, Value(2.0)), v_Rz});
Value v_F = Get(This, K_Finish);
Value v_Q = Mul(v_I, Value(4.0));
SetIndex(P3{Get(This, K_Tint), v_Q, Mul(GetIndex(Get(v_F, K_Colour), Value(0.0)), Value(255.0))});
SetIndex(P3{Get(This, K_Tint), Add(v_Q, Value(1.0)), Mul(GetIndex(Get(v_F, K_Colour), Value(1.0)), Value(255.0))});
SetIndex(P3{Get(This, K_Tint), Add(v_Q, Value(2.0)), Mul(GetIndex(Get(v_F, K_Colour), Value(2.0)), Value(255.0))});
SetIndex(P3{Get(This, K_Tint), Add(v_Q, Value(3.0)), Mul((([&]() -> Value { Value l_ = Get(v_F, K_Luminous); if (!IsNullish(l_)) return l_; return Value(0.0); }())), Value(255.0))});
SetIndex(P3{Get(This, K_Finishing), v_Q, Mul(Get(v_F, K_Roughness), Value(255.0))});
SetIndex(P3{Get(This, K_Finishing), Add(v_Q, Value(1.0)), Mul(Get(v_F, K_Metalness), Value(255.0))});
SetIndex(P3{Get(This, K_Finishing), Add(v_Q, Value(2.0)), Mul((([&]() -> Value { Value l_ = Get(v_F, K_Livery); if (!IsNullish(l_)) return l_; return Value(0.0); }())), Value(255.0))});
SetIndex(P3{Get(This, K_Finishing), Add(v_Q, Value(3.0)), Mul((([&]() -> Value { Value l_ = Get(v_F, K_Occlusion); if (!IsNullish(l_)) return l_; return Value(1.0); }())), Value(255.0))});
SetIndex(P3{Get(This, K_Damage), v_Q, Mul(v_Strain, Value(255.0))});
SetIndex(P3{Get(This, K_Damage), Add(v_Q, Value(1.0)), Mul(Get(This, K_Soot), Value(255.0))});
SetIndex(P3{Get(This, K_Damage), Add(v_Q, Value(2.0)), Mul(Get(This, K_Rust), Value(255.0))});
SetIndex(P3{Get(This, K_Damage), Add(v_Q, Value(3.0)), Mul(v_Edge, Value(255.0))});
return v_I;
return Value();
})},
{K_Vertex, MakeFn([=](const Value& This, Args A_) mutable -> Value {
Value v_X = A_[0];
Value v_Y = A_[1];
Value v_Z = A_[2];
Value v_Nx = A_[3];
Value v_Ny = A_[4];
Value v_Nz = A_[5];
Value v_M = Get(This, K_Active);
Value v_Px = Add(Add(Add(Mul(GetIndex(v_M, Value(0.0)), v_X), Mul(GetIndex(v_M, Value(3.0)), v_Y)), Mul(GetIndex(v_M, Value(6.0)), v_Z)), GetIndex(v_M, Value(9.0)));
Value v_Py = Add(Add(Add(Mul(GetIndex(v_M, Value(1.0)), v_X), Mul(GetIndex(v_M, Value(4.0)), v_Y)), Mul(GetIndex(v_M, Value(7.0)), v_Z)), GetIndex(v_M, Value(10.0)));
Value v_Pz = Add(Add(Add(Mul(GetIndex(v_M, Value(2.0)), v_X), Mul(GetIndex(v_M, Value(5.0)), v_Y)), Mul(GetIndex(v_M, Value(8.0)), v_Z)), GetIndex(v_M, Value(11.0)));
Value v_Ax = Add(Add(Mul(GetIndex(v_M, Value(0.0)), v_Nx), Mul(GetIndex(v_M, Value(3.0)), v_Ny)), Mul(GetIndex(v_M, Value(6.0)), v_Nz));
Value v_Ay = Add(Add(Mul(GetIndex(v_M, Value(1.0)), v_Nx), Mul(GetIndex(v_M, Value(4.0)), v_Ny)), Mul(GetIndex(v_M, Value(7.0)), v_Nz));
Value v_Az = Add(Add(Mul(GetIndex(v_M, Value(2.0)), v_Nx), Mul(GetIndex(v_M, Value(5.0)), v_Ny)), Mul(GetIndex(v_M, Value(8.0)), v_Nz));
Value v_L = ([&]() -> Value { Value l_ = Math_hypot({v_Ax, v_Ay, v_Az}); if (Truthy(l_)) return l_; return Value(1.0); }());
return CallMethod(This, K_PlacedVertex, {v_Px, v_Py, v_Pz, Div(v_Ax, v_L), Div(v_Ay, v_L), Div(v_Az, v_L), v_Px, v_Py, v_Pz});
return Value();
})},
{K_Triangle, MakeFn([=](const Value& This, Args A_) mutable -> Value {
Value v_A = A_[0];
Value v_B = A_[1];
Value v_C = A_[2];
if (Gt(Add(Get(This, K_IndexCount), Value(3.0)), Get(Get(This, K_Index), K_length))) {
{
Value v_Out = NewTyped(TypedKind::Uint32, {Mul(Get(Get(This, K_Index), K_length), Value(2.0))});
CallMethod(v_Out, K_set, {Get(This, K_Index)});
Set(This, K_Index, v_Out);
}
}
Value v_P = Get(This, K_Position);
Value v_N = Get(This, K_Normal);
Value v_Ux = Sub(GetIndex(v_P, Mul(v_B, Value(3.0))), GetIndex(v_P, Mul(v_A, Value(3.0))));
Value v_Uy = Sub(GetIndex(v_P, Add(Mul(v_B, Value(3.0)), Value(1.0))), GetIndex(v_P, Add(Mul(v_A, Value(3.0)), Value(1.0))));
Value v_Uz = Sub(GetIndex(v_P, Add(Mul(v_B, Value(3.0)), Value(2.0))), GetIndex(v_P, Add(Mul(v_A, Value(3.0)), Value(2.0))));
Value v_Vx = Sub(GetIndex(v_P, Mul(v_C, Value(3.0))), GetIndex(v_P, Mul(v_A, Value(3.0))));
Value v_Vy = Sub(GetIndex(v_P, Add(Mul(v_C, Value(3.0)), Value(1.0))), GetIndex(v_P, Add(Mul(v_A, Value(3.0)), Value(1.0))));
Value v_Vz = Sub(GetIndex(v_P, Add(Mul(v_C, Value(3.0)), Value(2.0))), GetIndex(v_P, Add(Mul(v_A, Value(3.0)), Value(2.0))));
Value v_Cx = Sub(Mul(v_Uy, v_Vz), Mul(v_Uz, v_Vy));
Value v_Cy = Sub(Mul(v_Uz, v_Vx), Mul(v_Ux, v_Vz));
Value v_Cz = Sub(Mul(v_Ux, v_Vy), Mul(v_Uy, v_Vx));
if (Lt(Add(Add(Mul(v_Cx, v_Cx), Mul(v_Cy, v_Cy)), Mul(v_Cz, v_Cz)), Value(1e-18))) {
return Value();
}
Value v_Facing = Add(Add(Mul(v_Cx, (Add(Add(GetIndex(v_N, Mul(v_A, Value(3.0))), GetIndex(v_N, Mul(v_B, Value(3.0)))), GetIndex(v_N, Mul(v_C, Value(3.0)))))), Mul(v_Cy, (Add(Add(GetIndex(v_N, Add(Mul(v_A, Value(3.0)), Value(1.0))), GetIndex(v_N, Add(Mul(v_B, Value(3.0)), Value(1.0)))), GetIndex(v_N, Add(Mul(v_C, Value(3.0)), Value(1.0))))))), Mul(v_Cz, (Add(Add(GetIndex(v_N, Add(Mul(v_A, Value(3.0)), Value(2.0))), GetIndex(v_N, Add(Mul(v_B, Value(3.0)), Value(2.0)))), GetIndex(v_N, Add(Mul(v_C, Value(3.0)), Value(2.0)))))));
SetIndex(P3{Get(This, K_Index), ([&]() -> Value { Value o_ = This; double old_ = ToNum(Get(o_, K_IndexCount)); Set(o_, K_IndexCount, Value(old_ + 1.0)); return Value(old_); }()), v_A});
SetIndex(P3{Get(This, K_Index), ([&]() -> Value { Value o_ = This; double old_ = ToNum(Get(o_, K_IndexCount)); Set(o_, K_IndexCount, Value(old_ + 1.0)); return Value(old_); }()), (Lt(v_Facing, Value(0.0)) ? Value(v_C) : Value(v_B))});
SetIndex(P3{Get(This, K_Index), ([&]() -> Value { Value o_ = This; double old_ = ToNum(Get(o_, K_IndexCount)); Set(o_, K_IndexCount, Value(old_ + 1.0)); return Value(old_); }()), (Lt(v_Facing, Value(0.0)) ? Value(v_B) : Value(v_C))});
return Value();
})},
{K_Quad, MakeFn([=](const Value& This, Args A_) mutable -> Value {
Value v_A = A_[0];
Value v_B = A_[1];
Value v_C = A_[2];
Value v_D = A_[3];
CallMethod(This, K_Triangle, {v_A, v_B, v_C});
CallMethod(This, K_Triangle, {v_A, v_C, v_D});
return Value();
})},
{K_Box, MakeFn([=](const Value& This, Args A_) mutable -> Value {
Value v_Cx = A_[0];
Value v_Cy = A_[1];
Value v_Cz = A_[2];
Value v_Sx = A_[3];
Value v_Sy = A_[4];
Value v_Sz = A_[5];
Value v_Bevel = A_[6];
if (IsUndef(v_Bevel)) v_Bevel = Value(0.012);
Value v_H = MakeArray({Div(v_Sx, Value(2.0)), Div(v_Sy, Value(2.0)), Div(v_Sz, Value(2.0))});
Value v_R = Math_min({v_Bevel, Mul(GetIndex(v_H, Value(0.0)), Value(0.49)), Mul(GetIndex(v_H, Value(1.0)), Value(0.49)), Mul(GetIndex(v_H, Value(2.0)), Value(0.49))});
{
Value v_Axis = Value(0.0);
for (; Lt(v_Axis, Value(3.0)); PostAdd(v_Axis, 1.0)) {
{
Value v_U = Mod((Add(v_Axis, Value(1.0))), Value(3.0));
Value v_W = Mod((Add(v_Axis, Value(2.0))), Value(3.0));
{
Value t1_ = Iter(MakeArray({Neg(Value(1.0)), Value(1.0)}));
for (size_t t2_ = 0u; t2_ < Length(t1_); ++t2_) {
Value v_Side = ElementAt(t1_, t2_);
{
Value v_Grid = MakeArray(Args());
Value v_Count = (Gt(v_R, Value(0.0)) ? Value(Value(4.0)) : Value(Value(2.0)));
Value v_Along = MakeFn([=](const Value& Self_, Args A_) mutable -> Value {
Value v_Half = A_[0];
Value v_K = A_[1];
return (SEq(v_Count, Value(2.0)) ? Value((Truthy(v_K) ? Value(v_Half) : Value(Neg(v_Half)))) : Value((SEq(v_K, Value(0.0)) ? Value(Neg(v_Half)) : Value((SEq(v_K, Value(1.0)) ? Value(Add(Neg(v_Half), v_R)) : Value((SEq(v_K, Value(2.0)) ? Value(Sub(v_Half, v_R)) : Value(v_Half))))))));
return Value();
});
{
Value v_I = Value(0.0);
for (; Lt(v_I, v_Count); PostAdd(v_I, 1.0)) {
{
{
Value v_J = Value(0.0);
for (; Lt(v_J, v_Count); PostAdd(v_J, 1.0)) {
{
Value v_P = MakeArray({Value(0.0), Value(0.0), Value(0.0)});
SetIndex(P3{v_P, v_Axis, Mul(v_Side, GetIndex(v_H, v_Axis))});
SetIndex(P3{v_P, v_U, Call(v_Along, Value(), {GetIndex(v_H, v_U), v_I})});
SetIndex(P3{v_P, v_W, Call(v_Along, Value(), {GetIndex(v_H, v_W), v_J})});
Value v_N = MakeArray({Value(0.0), Value(0.0), Value(0.0)});
SetIndex(P3{v_N, v_Axis, v_Side});
if (Gt(v_R, Value(0.0))) {
{
if ((SEq(v_I, Value(0.0)) || SEq(v_I, Value(3.0)))) {
SetIndex(P3{v_N, v_U, (SEq(v_I, Value(0.0)) ? Value(Neg(Value(1.0))) : Value(Value(1.0)))});
}
if ((SEq(v_J, Value(0.0)) || SEq(v_J, Value(3.0)))) {
SetIndex(P3{v_N, v_W, (SEq(v_J, Value(0.0)) ? Value(Neg(Value(1.0))) : Value(Value(1.0)))});
}
Value v_L = Math_hypot({GetIndex(v_N, Value(0.0)), GetIndex(v_N, Value(1.0)), GetIndex(v_N, Value(2.0))});
{
Value v_K = Value(0.0);
for (; Lt(v_K, Value(3.0)); PostAdd(v_K, 1.0)) {
{
Value v_Q = Math_max({Add(Neg(GetIndex(v_H, v_K)), v_R), Math_min({Sub(GetIndex(v_H, v_K), v_R), GetIndex(v_P, v_K)})});
SetIndex(P3{v_P, v_K, Add(v_Q, Mul(Div(GetIndex(v_N, v_K), v_L), v_R))});
}
}
}
}
}
CallMethod(v_Grid, K_push, {CallMethod(This, K_Vertex, {Add(v_Cx, GetIndex(v_P, Value(0.0))), Add(v_Cy, GetIndex(v_P, Value(1.0))), Add(v_Cz, GetIndex(v_P, Value(2.0))), GetIndex(v_N, Value(0.0)), GetIndex(v_N, Value(1.0)), GetIndex(v_N, Value(2.0))})});
}
}
}
}
}
}
{
Value v_I = Value(0.0);
for (; Lt(v_I, Sub(v_Count, Value(1.0))); PostAdd(v_I, 1.0)) {
{
{
Value v_J = Value(0.0);
for (; Lt(v_J, Sub(v_Count, Value(1.0))); PostAdd(v_J, 1.0)) {
CallMethod(This, K_Quad, {GetIndex(v_Grid, Add(Mul(v_I, v_Count), v_J)), GetIndex(v_Grid, Add(Mul((Add(v_I, Value(1.0))), v_Count), v_J)), GetIndex(v_Grid, Add(Add(Mul((Add(v_I, Value(1.0))), v_Count), v_J), Value(1.0))), GetIndex(v_Grid, Add(Add(Mul(v_I, v_Count), v_J), Value(1.0)))});
}
}
}
}
}
}
}
}
}
}
}
return Value();
})},
{K_Lathe, MakeFn([=](const Value& This, Args A_) mutable -> Value {
Value v_Profile = A_[0];
Value v_Segments = A_[1];
Value v_Axis = A_[2];
Value v_Cx = A_[3];
Value v_Cy = A_[4];
Value v_Cz = A_[5];
Value v_From = A_[6];
if (IsUndef(v_From)) v_From = Value(0.0);
Value v_Sweep = A_[7];
if (IsUndef(v_Sweep)) v_Sweep = Mul(Value(3.141592653589793), Value(2.0));
Value v_Normals = MakeArray(Args());
{
Value v_I = Value(0.0);
for (; Lt(v_I, Sub(Get(v_Profile, K_length), Value(1.0))); PostAdd(v_I, 1.0)) {
{
Value v_Dr = Sub(GetIndex(GetIndex(v_Profile, Add(v_I, Value(1.0))), Value(0.0)), GetIndex(GetIndex(v_Profile, v_I), Value(0.0)));
Value v_Da = Sub(GetIndex(GetIndex(v_Profile, Add(v_I, Value(1.0))), Value(1.0)), GetIndex(GetIndex(v_Profile, v_I), Value(1.0)));
Value v_L = ([&]() -> Value { Value l_ = Math_hypot({v_Dr, v_Da}); if (Truthy(l_)) return l_; return Value(1.0); }());
CallMethod(v_Normals, K_push, {MakeArray({Div(v_Da, v_L), Div(Neg(v_Dr), v_L)})});
}
}
}
Value v_Ring = MakeFn([=](const Value& Self_, Args A_) mutable -> Value {
Value v_Radius = A_[0];
Value v_Along = A_[1];
Value v_Nr = A_[2];
Value v_Na = A_[3];
Value v_Out = MakeArray(Args());
{
Value v_S = Value(0.0);
for (; Le(v_S, v_Segments); PostAdd(v_S, 1.0)) {
{
Value v_Angle = Add(v_From, Div(Mul(v_Sweep, v_S), v_Segments));
Value v_C = Math_cos({v_Angle});
Value v_Si = Math_sin({v_Angle});
if (SEq(v_Axis, S_9)) {
CallMethod(v_Out, K_push, {CallMethod(This, K_Vertex, {Add(v_Cx, v_Along), Add(v_Cy, Mul(v_Radius, v_C)), Add(v_Cz, Mul(v_Radius, v_Si)), v_Na, Mul(v_Nr, v_C), Mul(v_Nr, v_Si)})});
} else {
if (SEq(v_Axis, S_10)) {
CallMethod(v_Out, K_push, {CallMethod(This, K_Vertex, {Add(v_Cx, Mul(v_Radius, v_C)), Add(v_Cy, v_Along), Add(v_Cz, Mul(v_Radius, v_Si)), Mul(v_Nr, v_C), v_Na, Mul(v_Nr, v_Si)})});
} else {
CallMethod(v_Out, K_push, {CallMethod(This, K_Vertex, {Add(v_Cx, Mul(v_Radius, v_C)), Add(v_Cy, Mul(v_Radius, v_Si)), Add(v_Cz, v_Along), Mul(v_Nr, v_C), Mul(v_Nr, v_Si), v_Na})});
}
}
}
}
}
return v_Out;
return Value();
});
Value v_Blend = MakeFn([=](const Value& Self_, Args A_) mutable -> Value {
Value v_I = A_[0];
Value v_J = A_[1];
if ((Lt(v_I, Value(0.0)) || Ge(v_J, Get(v_Normals, K_length)))) {
return GetIndex(v_Normals, (Lt(v_I, Value(0.0)) ? Value(v_J) : Value(v_I)));
}
Value v_Dot = Add(Mul(GetIndex(GetIndex(v_Normals, v_I), Value(0.0)), GetIndex(GetIndex(v_Normals, v_J), Value(0.0))), Mul(GetIndex(GetIndex(v_Normals, v_I), Value(1.0)), GetIndex(GetIndex(v_Normals, v_J), Value(1.0))));
if (Lt(v_Dot, Value(0.85))) {
return MakeArray({Value(std::numeric_limits<double>::quiet_NaN()), Value(std::numeric_limits<double>::quiet_NaN())});
}
return MakeArray({Add(GetIndex(GetIndex(v_Normals, v_I), Value(0.0)), GetIndex(GetIndex(v_Normals, v_J), Value(0.0))), Add(GetIndex(GetIndex(v_Normals, v_I), Value(1.0)), GetIndex(GetIndex(v_Normals, v_J), Value(1.0)))});
return Value();
});
Value v_Shared = Null();
{
Value v_I = Value(0.0);
for (; Lt(v_I, Sub(Get(v_Profile, K_length), Value(1.0))); PostAdd(v_I, 1.0)) {
{
Value v_Entry = Call(v_Blend, Value(), {Sub(v_I, Value(1.0)), v_I});
Value v_Exit = Call(v_Blend, Value(), {v_I, Add(v_I, Value(1.0))});
Value v_Near = ([&]() -> Value { Value l_ = v_Shared; if (!IsNullish(l_)) return l_; return Call(v_Ring, Value(), {GetIndex(GetIndex(v_Profile, v_I), Value(0.0)), GetIndex(GetIndex(v_Profile, v_I), Value(1.0)), (Truthy(Number_isNaN({GetIndex(v_Entry, Value(0.0))})) ? Value(GetIndex(GetIndex(v_Normals, v_I), Value(0.0))) : Value(GetIndex(v_Entry, Value(0.0)))), (Truthy(Number_isNaN({GetIndex(v_Entry, Value(0.0))})) ? Value(GetIndex(GetIndex(v_Normals, v_I), Value(1.0))) : Value(GetIndex(v_Entry, Value(1.0))))}); }());
Value v_Sharp = Number_isNaN({GetIndex(v_Exit, Value(0.0))});
Value v_Far = Call(v_Ring, Value(), {GetIndex(GetIndex(v_Profile, Add(v_I, Value(1.0))), Value(0.0)), GetIndex(GetIndex(v_Profile, Add(v_I, Value(1.0))), Value(1.0)), (Truthy(v_Sharp) ? Value(GetIndex(GetIndex(v_Normals, v_I), Value(0.0))) : Value(GetIndex(v_Exit, Value(0.0)))), (Truthy(v_Sharp) ? Value(GetIndex(GetIndex(v_Normals, v_I), Value(1.0))) : Value(GetIndex(v_Exit, Value(1.0))))});
{
Value v_S = Value(0.0);
for (; Lt(v_S, v_Segments); PostAdd(v_S, 1.0)) {
CallMethod(This, K_Quad, {GetIndex(v_Near, v_S), GetIndex(v_Near, Add(v_S, Value(1.0))), GetIndex(v_Far, Add(v_S, Value(1.0))), GetIndex(v_Far, v_S)});
}
}
(v_Shared = (Truthy(v_Sharp) ? Value(Null()) : Value(v_Far)));
}
}
}
return Value();
})},
{K_Cylinder, MakeFn([=](const Value& This, Args A_) mutable -> Value {
Value v_A = A_[0];
Value v_B = A_[1];
Value v_Radius = A_[2];
Value v_Segments = A_[3];
if (IsUndef(v_Segments)) v_Segments = Value(14.0);
Value v_Bevel = A_[4];
if (IsUndef(v_Bevel)) v_Bevel = Value(0.006);
Value v_D = MakeArray({Sub(GetIndex(v_B, Value(0.0)), GetIndex(v_A, Value(0.0))), Sub(GetIndex(v_B, Value(1.0)), GetIndex(v_A, Value(1.0))), Sub(GetIndex(v_B, Value(2.0)), GetIndex(v_A, Value(2.0)))});
Value v_L = Math_hypot(SpreadList({{v_D, true}}));
Value v_R = Math_min({v_Bevel, Mul(v_Radius, Value(0.4)), Mul(v_L, Value(0.3))});
Value v_Yaw = Math_atan2({Neg(GetIndex(v_D, Value(2.0))), GetIndex(v_D, Value(0.0))});
Value v_Pitch = Math_asin({Math_max({Neg(Value(1.0)), Math_min({Value(1.0), Div(GetIndex(v_D, Value(1.0)), v_L)})})});
CallMethod(This, K_Within, {F_PlaceAt(Value(), {GetIndex(v_A, Value(0.0)), GetIndex(v_A, Value(1.0)), GetIndex(v_A, Value(2.0)), v_Yaw, v_Pitch}), MakeFn([=](const Value& Self_, Args A_) mutable -> Value {
CallMethod(This, K_Lathe, {MakeArray({MakeArray({Value(0.0), Value(0.0)}), MakeArray({Sub(v_Radius, v_R), Value(0.0)}), MakeArray({v_Radius, v_R}), MakeArray({v_Radius, Sub(v_L, v_R)}), MakeArray({Sub(v_Radius, v_R), v_L}), MakeArray({Value(0.0), v_L})}), v_Segments, S_9, Value(0.0), Value(0.0), Value(0.0)});
return Value();
})});
return Value();
})},
{K_Dome, MakeFn([=](const Value& This, Args A_) mutable -> Value {
Value v_Cx = A_[0];
Value v_Cy = A_[1];
Value v_Cz = A_[2];
Value v_Radius = A_[3];
Value v_Height = A_[4];
Value v_Nx = A_[5];
Value v_Ny = A_[6];
Value v_Nz = A_[7];
Value v_Segments = A_[8];
if (IsUndef(v_Segments)) v_Segments = Value(7.0);
Value v_Rings = A_[9];
if (IsUndef(v_Rings)) v_Rings = Value(2.0);
Value v_Yaw = Math_atan2({Neg(v_Nz), v_Nx});
Value v_Pitch = Math_asin({Math_max({Neg(Value(1.0)), Math_min({Value(1.0), v_Ny})})});
Value v_Profile = MakeArray(Args());
{
Value v_R = Value(0.0);
for (; Le(v_R, v_Rings); PostAdd(v_R, 1.0)) {
{
Value v_T = Mul(Mul(Div(v_R, v_Rings), Value(3.141592653589793)), Value(0.5));
CallMethod(v_Profile, K_push, {MakeArray({Mul(P2{v_Radius, Math_cos({v_T})}), Mul(P2{v_Height, Math_sin({v_T})})})});
}
}
}
CallMethod(This, K_Within, {F_PlaceAt(Value(), {v_Cx, v_Cy, v_Cz, v_Yaw, v_Pitch}), MakeFn([=](const Value& Self_, Args A_) mutable -> Value {
return CallMethod(This, K_Lathe, {v_Profile, v_Segments, S_9, Value(0.0), Value(0.0), Value(0.0)});
return Value();
})});
return Value();
})},
{K_Tube, MakeFn([=](const Value& This, Args A_) mutable -> Value {
Value v_Path = A_[0];
Value v_Radius = A_[1];
Value v_Segments = A_[2];
if (IsUndef(v_Segments)) v_Segments = Value(8.0);
Value v_Capped = A_[3];
if (IsUndef(v_Capped)) v_Capped = Value(true);
Value v_Count = Get(v_Path, K_length);
if (Lt(v_Count, Value(2.0))) {
return Value();
}
Value v_Ux = Value(0.0);
Value v_Uy = Value(0.0);
Value v_Uz = Value(0.0);
Value v_Previous = Null();
{
Value v_I = Value(0.0);
for (; Lt(v_I, v_Count); PostAdd(v_I, 1.0)) {
{
Value v_A = GetIndex(P2{v_Path, Math_max({Value(0.0), Sub(v_I, Value(1.0))})});
Value v_B = GetIndex(P2{v_Path, Math_min({Sub(v_Count, Value(1.0)), Add(v_I, Value(1.0))})});
Value v_Tx = Sub(GetIndex(v_B, Value(0.0)), GetIndex(v_A, Value(0.0)));
Value v_Ty = Sub(GetIndex(v_B, Value(1.0)), GetIndex(v_A, Value(1.0)));
Value v_Tz = Sub(GetIndex(v_B, Value(2.0)), GetIndex(v_A, Value(2.0)));
Value v_L = ([&]() -> Value { Value l_ = Math_hypot({v_Tx, v_Ty, v_Tz}); if (Truthy(l_)) return l_; return Value(1.0); }());
(v_Tx = Div(P2{v_Tx, v_L}));
(v_Ty = Div(P2{v_Ty, v_L}));
(v_Tz = Div(P2{v_Tz, v_L}));
if (SEq(v_I, Value(0.0))) {
{
if (Lt(P2{Math_abs({v_Ty}), Value(0.9)})) {
([&]() -> Value { Value s_ = MakeArray({Value(0.0), Value(1.0), Value(0.0)}); v_Ux = GetIndex(s_, Value(0.0)); v_Uy = GetIndex(s_, Value(1.0)); v_Uz = GetIndex(s_, Value(2.0)); return s_; }());
} else {
([&]() -> Value { Value s_ = MakeArray({Value(1.0), Value(0.0), Value(0.0)}); v_Ux = GetIndex(s_, Value(0.0)); v_Uy = GetIndex(s_, Value(1.0)); v_Uz = GetIndex(s_, Value(2.0)); return s_; }());
}
}
}
Value v_Dot = Add(Add(Mul(v_Ux, v_Tx), Mul(v_Uy, v_Ty)), Mul(v_Uz, v_Tz));
(v_Ux = Sub(P2{v_Ux, Mul(v_Dot, v_Tx)}));
(v_Uy = Sub(P2{v_Uy, Mul(v_Dot, v_Ty)}));
(v_Uz = Sub(P2{v_Uz, Mul(v_Dot, v_Tz)}));
Value v_M = ([&]() -> Value { Value l_ = Math_hypot({v_Ux, v_Uy, v_Uz}); if (Truthy(l_)) return l_; return Value(1.0); }());
(v_Ux = Div(P2{v_Ux, v_M}));
(v_Uy = Div(P2{v_Uy, v_M}));
(v_Uz = Div(P2{v_Uz, v_M}));
Value v_Wx = Sub(Mul(v_Ty, v_Uz), Mul(v_Tz, v_Uy));
Value v_Wy = Sub(Mul(v_Tz, v_Ux), Mul(v_Tx, v_Uz));
Value v_Wz = Sub(Mul(v_Tx, v_Uy), Mul(v_Ty, v_Ux));
Value v_Ring = MakeArray(Args());
{
Value v_S = Value(0.0);
for (; Le(v_S, v_Segments); PostAdd(v_S, 1.0)) {
{
Value v_C = Math_cos({Mul(Mul(Div(v_S, v_Segments), Value(3.141592653589793)), Value(2.0))});
Value v_Si = Math_sin({Mul(Mul(Div(v_S, v_Segments), Value(3.141592653589793)), Value(2.0))});
Value v_Nx = Add(Mul(v_Ux, v_C), Mul(v_Wx, v_Si));
Value v_Ny = Add(Mul(v_Uy, v_C), Mul(v_Wy, v_Si));
Value v_Nz = Add(Mul(v_Uz, v_C), Mul(v_Wz, v_Si));
CallMethod(v_Ring, K_push, {CallMethod(This, K_Vertex, {Add(GetIndex(GetIndex(v_Path, v_I), Value(0.0)), Mul(v_Nx, v_Radius)), Add(GetIndex(GetIndex(v_Path, v_I), Value(1.0)), Mul(v_Ny, v_Radius)), Add(GetIndex(GetIndex(v_Path, v_I), Value(2.0)), Mul(v_Nz, v_Radius)), v_Nx, v_Ny, v_Nz})});
}
}
}
if (Truthy(v_Previous)) {
{
Value v_S = Value(0.0);
for (; Lt(v_S, v_Segments); PostAdd(v_S, 1.0)) {
CallMethod(This, K_Quad, {GetIndex(v_Previous, v_S), GetIndex(v_Previous, Add(v_S, Value(1.0))), GetIndex(v_Ring, Add(v_S, Value(1.0))), GetIndex(v_Ring, v_S)});
}
}
}
if ((Truthy(v_Capped) && ((SEq(v_I, Value(0.0)) || SEq(v_I, Sub(v_Count, Value(1.0))))))) {
{
Value v_Side = (SEq(v_I, Value(0.0)) ? Value(Neg(Value(1.0))) : Value(Value(1.0)));
Value v_Centre = CallMethod(This, K_Vertex, {GetIndex(GetIndex(v_Path, v_I), Value(0.0)), GetIndex(GetIndex(v_Path, v_I), Value(1.0)), GetIndex(GetIndex(v_Path, v_I), Value(2.0)), Mul(v_Tx, v_Side), Mul(v_Ty, v_Side), Mul(v_Tz, v_Side)});
Value v_Rim = MakeArray(Args());
{
Value v_S = Value(0.0);
for (; Le(v_S, v_Segments); PostAdd(v_S, 1.0)) {
{
Value v_C = Math_cos({Mul(Mul(Div(v_S, v_Segments), Value(3.141592653589793)), Value(2.0))});
Value v_Si = Math_sin({Mul(Mul(Div(v_S, v_Segments), Value(3.141592653589793)), Value(2.0))});
CallMethod(v_Rim, K_push, {CallMethod(This, K_Vertex, {Add(GetIndex(GetIndex(v_Path, v_I), Value(0.0)), Mul((Add(Mul(v_Ux, v_C), Mul(v_Wx, v_Si))), v_Radius)), Add(GetIndex(GetIndex(v_Path, v_I), Value(1.0)), Mul((Add(Mul(v_Uy, v_C), Mul(v_Wy, v_Si))), v_Radius)), Add(GetIndex(GetIndex(v_Path, v_I), Value(2.0)), Mul((Add(Mul(v_Uz, v_C), Mul(v_Wz, v_Si))), v_Radius)), Mul(v_Tx, v_Side), Mul(v_Ty, v_Side), Mul(v_Tz, v_Side)})});
}
}
}
{
Value v_S = Value(0.0);
for (; Lt(v_S, v_Segments); PostAdd(v_S, 1.0)) {
CallMethod(This, K_Triangle, {v_Centre, GetIndex(v_Rim, v_S), GetIndex(v_Rim, Add(v_S, Value(1.0)))});
}
}
}
}
(v_Previous = v_Ring);
}
}
}
return Value();
})},
{K_Spring, MakeFn([=](const Value& This, Args A_) mutable -> Value {
Value v_Cx = A_[0];
Value v_Cy = A_[1];
Value v_Cz = A_[2];
Value v_Radius = A_[3];
Value v_Wire = A_[4];
Value v_Height = A_[5];
Value v_Turns = A_[6];
Value v_Path = MakeArray(Args());
Value v_Steps = Math_round({Mul(v_Turns, Value(13.0))});
{
Value v_I = Value(0.0);
for (; Le(v_I, v_Steps); PostAdd(v_I, 1.0)) {
{
Value v_T = Div(v_I, v_Steps);
Value v_Eased = Math_max({Value(0.0), Math_min({Value(1.0), Div((Sub(v_T, Value(0.08))), Value(0.84))})});
Value v_Angle = Mul(Mul(Mul(v_T, v_Turns), Value(3.141592653589793)), Value(2.0));
CallMethod(v_Path, K_push, {MakeArray({Add(P2{v_Cx, Mul(P2{Math_cos({v_Angle}), v_Radius})}), Add(Add(v_Cy, v_Wire), Mul(v_Eased, (Sub(v_Height, Mul(v_Wire, Value(2.0)))))), Add(P2{v_Cz, Mul(P2{Math_sin({v_Angle}), v_Radius})})})});
}
}
}
CallMethod(This, K_Tube, {v_Path, v_Wire, Value(7.0)});
return Value();
})},
{K_Prism, MakeFn([=](const Value& This, Args A_) mutable -> Value {
Value v_Outline = A_[0];
Value v_Holes = A_[1];
Value v_Near = A_[2];
Value v_Far = A_[3];
Value v_Bevel = A_[4];
if (IsUndef(v_Bevel)) v_Bevel = Value(0.012);
Value v_Oriented = MakeFn([=](const Value& Self_, Args A_) mutable -> Value {
Value v_Ring = A_[0];
Value v_Positive = A_[1];
Value v_Area = Value(0.0);
{
Value v_I = Value(0.0);
for (; Lt(v_I, Get(v_Ring, K_length)); PostAdd(v_I, 1.0)) {
{
Value v_B = GetIndex(v_Ring, Mod((Add(v_I, Value(1.0))), Get(v_Ring, K_length)));
(v_Area = Add(P2{v_Area, Sub(Mul(GetIndex(GetIndex(v_Ring, v_I), Value(0.0)), GetIndex(v_B, Value(1.0))), Mul(GetIndex(v_B, Value(0.0)), GetIndex(GetIndex(v_Ring, v_I), Value(1.0))))}));
}
}
}
return (SEq(Value(Gt(v_Area, Value(0.0))), v_Positive) ? Value(MakeArray(SpreadList({{v_Ring, true}}))) : Value(CallMethod(MakeArray(SpreadList({{v_Ring, true}})), K_reverse, Args())));
return Value();
});
Value v_Rings = MakeArray(SpreadList({{Call(v_Oriented, Value(), {v_Outline, Value(true)}), false}, {CallMethod(v_Holes, K_map, {MakeFn([=](const Value& Self_, Args A_) mutable -> Value {
Value v_Hole = A_[0];
return Call(v_Oriented, Value(), {v_Hole, Value(false)});
return Value();
})}), true}}));
Value v_Inset = CallMethod(v_Rings, K_map, {MakeFn([=](const Value& Self_, Args A_) mutable -> Value {
Value v_Ring = A_[0];
return CallMethod(v_Ring, K_map, {MakeFn([=](const Value& Self_, Args A_) mutable -> Value {
Value v_P = A_[0];
Value v_I = A_[1];
Value v_A = GetIndex(v_Ring, Mod((Sub(Add(v_I, Get(v_Ring, K_length)), Value(1.0))), Get(v_Ring, K_length)));
Value v_B = GetIndex(v_Ring, Mod((Add(v_I, Value(1.0))), Get(v_Ring, K_length)));
Value v_L0 = ([&]() -> Value { Value l_ = Math_hypot({Sub(GetIndex(v_P, Value(0.0)), GetIndex(v_A, Value(0.0))), Sub(GetIndex(v_P, Value(1.0)), GetIndex(v_A, Value(1.0)))}); if (Truthy(l_)) return l_; return Value(1.0); }());
Value v_L1 = ([&]() -> Value { Value l_ = Math_hypot({Sub(GetIndex(v_B, Value(0.0)), GetIndex(v_P, Value(0.0))), Sub(GetIndex(v_B, Value(1.0)), GetIndex(v_P, Value(1.0)))}); if (Truthy(l_)) return l_; return Value(1.0); }());
Value v_N0 = MakeArray({Div(Neg((Sub(GetIndex(v_P, Value(1.0)), GetIndex(v_A, Value(1.0))))), v_L0), Div((Sub(GetIndex(v_P, Value(0.0)), GetIndex(v_A, Value(0.0)))), v_L0)});
Value v_N1 = MakeArray({Div(Neg((Sub(GetIndex(v_B, Value(1.0)), GetIndex(v_P, Value(1.0))))), v_L1), Div((Sub(GetIndex(v_B, Value(0.0)), GetIndex(v_P, Value(0.0)))), v_L1)});
Value v_Mx = Add(GetIndex(v_N0, Value(0.0)), GetIndex(v_N1, Value(0.0)));
Value v_My = Add(GetIndex(v_N0, Value(1.0)), GetIndex(v_N1, Value(1.0)));
Value v_Miter = Math_min({Value(2.0), Div(P2{Value(2.0), Math_max({Value(0.3), Add(Mul(v_Mx, v_Mx), Mul(v_My, v_My))})})});
return MakeArray({Add(GetIndex(v_P, Value(0.0)), Mul(Mul(v_Mx, v_Miter), v_Bevel)), Add(GetIndex(v_P, Value(1.0)), Mul(Mul(v_My, v_Miter), v_Bevel))});
return Value();
})});
return Value();
})});
Value v_Lids = F_TriangulateRings(Value(), {v_Inset});
{
Value t3_ = Iter(MakeArray({Neg(Value(1.0)), Value(1.0)}));
for (size_t t4_ = 0u; t4_ < Length(t3_); ++t4_) {
Value v_Side = ElementAt(t3_, t4_);
{
Value v_Z = (Lt(v_Side, Value(0.0)) ? Value(Math_min({v_Near, v_Far})) : Value(Math_max({v_Near, v_Far})));
Value v_Lid = CallMethod(Get(v_Lids, K_Points), K_map, {MakeFn([=](const Value& Self_, Args A_) mutable -> Value {
Value v_P = A_[0];
return CallMethod(This, K_Vertex, {GetIndex(v_P, Value(0.0)), GetIndex(v_P, Value(1.0)), v_Z, Value(0.0), Value(0.0), v_Side});
return Value();
})});
{
Value v_I = Value(0.0);
for (; Lt(v_I, Get(Get(v_Lids, K_Triangles), K_length)); (v_I = Add(P2{v_I, Value(3.0)}))) {
CallMethod(This, K_Triangle, {GetIndex(v_Lid, GetIndex(Get(v_Lids, K_Triangles), v_I)), GetIndex(v_Lid, GetIndex(Get(v_Lids, K_Triangles), Add(v_I, Value(1.0)))), GetIndex(v_Lid, GetIndex(Get(v_Lids, K_Triangles), Add(v_I, Value(2.0))))});
}
}
}
}
}
Value v_Z0 = Math_min({v_Near, v_Far});
Value v_Z1 = Math_max({v_Near, v_Far});
CallMethod(v_Rings, K_forEach, {MakeFn([=](const Value& Self_, Args A_) mutable -> Value {
Value v_Ring = A_[0];
Value v_RingIndex = A_[1];
Value v_Edge = CallMethod(v_Ring, K_map, {MakeFn([=](const Value& Self_, Args A_) mutable -> Value {
Value v_P = A_[0];
Value v_I = A_[1];
Value v_B = GetIndex(v_Ring, Mod((Add(v_I, Value(1.0))), Get(v_Ring, K_length)));
Value v_L = ([&]() -> Value { Value l_ = Math_hypot({Sub(GetIndex(v_B, Value(0.0)), GetIndex(v_P, Value(0.0))), Sub(GetIndex(v_B, Value(1.0)), GetIndex(v_P, Value(1.0)))}); if (Truthy(l_)) return l_; return Value(1.0); }());
return MakeArray({Div((Sub(GetIndex(v_B, Value(1.0)), GetIndex(v_P, Value(1.0)))), v_L), Div(Neg((Sub(GetIndex(v_B, Value(0.0)), GetIndex(v_P, Value(0.0))))), v_L)});
return Value();
})});
{
Value v_I = Value(0.0);
for (; Lt(v_I, Get(v_Ring, K_length)); PostAdd(v_I, 1.0)) {
{
Value v_J = Mod((Add(v_I, Value(1.0))), Get(v_Ring, K_length));
Value v_Soften = MakeFn([=](const Value& Self_, Args A_) mutable -> Value {
Value v_Own = A_[0];
Value v_Other = A_[1];
return (Gt(Add(Mul(GetIndex(v_Own, Value(0.0)), GetIndex(v_Other, Value(0.0))), Mul(GetIndex(v_Own, Value(1.0)), GetIndex(v_Other, Value(1.0)))), Value(0.8)) ? Value(MakeArray({Add(GetIndex(v_Own, Value(0.0)), GetIndex(v_Other, Value(0.0))), Add(GetIndex(v_Own, Value(1.0)), GetIndex(v_Other, Value(1.0)))})) : Value(v_Own));
return Value();
});
Value v_Na = Call(v_Soften, Value(), {GetIndex(v_Edge, v_I), GetIndex(v_Edge, Mod((Sub(Add(v_I, Get(v_Ring, K_length)), Value(1.0))), Get(v_Ring, K_length)))});
Value v_Nb = Call(v_Soften, Value(), {GetIndex(v_Edge, v_I), GetIndex(v_Edge, v_J)});
Value v_Rows = MakeArray(Args());
Value v_Steps = MakeArray({MakeArray({GetIndex(GetIndex(v_Inset, v_RingIndex), v_I), GetIndex(GetIndex(v_Inset, v_RingIndex), v_J), v_Z0, Neg(Value(1.0))}), MakeArray({GetIndex(v_Ring, v_I), GetIndex(v_Ring, v_J), Add(v_Z0, v_Bevel), Value(0.0)}), MakeArray({GetIndex(v_Ring, v_I), GetIndex(v_Ring, v_J), Sub(v_Z1, v_Bevel), Value(0.0)}), MakeArray({GetIndex(GetIndex(v_Inset, v_RingIndex), v_I), GetIndex(GetIndex(v_Inset, v_RingIndex), v_J), v_Z1, Value(1.0)})});
{
Value t5_ = Iter(v_Steps);
for (size_t t6_ = 0u; t6_ < Length(t5_); ++t6_) {
Value t7_ = ElementAt(t5_, t6_);
Value v_A = GetIndex(t7_, Value(0.0));
Value v_B = GetIndex(t7_, Value(1.0));
Value v_Z = GetIndex(t7_, Value(2.0));
Value v_Tilt = GetIndex(t7_, Value(3.0));
CallMethod(v_Rows, K_push, {MakeArray({CallMethod(This, K_Vertex, {GetIndex(v_A, Value(0.0)), GetIndex(v_A, Value(1.0)), v_Z, GetIndex(v_Na, Value(0.0)), GetIndex(v_Na, Value(1.0)), v_Tilt}), CallMethod(This, K_Vertex, {GetIndex(v_B, Value(0.0)), GetIndex(v_B, Value(1.0)), v_Z, GetIndex(v_Nb, Value(0.0)), GetIndex(v_Nb, Value(1.0)), v_Tilt})})});
}
}
{
Value v_R = Value(0.0);
for (; Lt(v_R, Value(3.0)); PostAdd(v_R, 1.0)) {
CallMethod(This, K_Quad, {GetIndex(GetIndex(v_Rows, v_R), Value(0.0)), GetIndex(GetIndex(v_Rows, v_R), Value(1.0)), GetIndex(GetIndex(v_Rows, Add(v_R, Value(1.0))), Value(1.0)), GetIndex(GetIndex(v_Rows, Add(v_R, Value(1.0))), Value(0.0))});
}
}
}
}
}
return Value();
})});
return Value();
})},
{K_RefineLongEdges, MakeFn([=](const Value& This, Args A_) mutable -> Value {
Value v_IndexStart = A_[0];
Value v_Bake = A_[1];
Value v_Midpoints = NewMap(Args());
Value v_P = MakeFn([=](const Value& Self_, Args A_) mutable -> Value {
return Get(This, K_Position);
return Value();
});
Value v_Span = MakeFn([=](const Value& Self_, Args A_) mutable -> Value {
Value v_A = A_[0];
Value v_B = A_[1];
return Math_hypot({Sub(P2{GetIndex(P2{Call(v_P, Value(), Args()), Mul(v_A, Value(3.0))}), GetIndex(P2{Call(v_P, Value(), Args()), Mul(v_B, Value(3.0))})}), Sub(P2{GetIndex(P2{Call(v_P, Value(), Args()), Add(Mul(v_A, Value(3.0)), Value(1.0))}), GetIndex(P2{Call(v_P, Value(), Args()), Add(Mul(v_B, Value(3.0)), Value(1.0))})}), Sub(P2{GetIndex(P2{Call(v_P, Value(), Args()), Add(Mul(v_A, Value(3.0)), Value(2.0))}), GetIndex(P2{Call(v_P, Value(), Args()), Add(Mul(v_B, Value(3.0)), Value(2.0))})})});
return Value();
});
Value v_Splits = MakeFn([=](const Value& Self_, Args A_) mutable -> Value {
Value v_A = A_[0];
Value v_B = A_[1];
Value v_Length = A_[2];
return ([&]() -> Value { Value l_ = Value(Gt(v_Length, Value(2.2))); if (Truthy(l_)) return l_; return ([&]() -> Value { Value l_ = Value(Gt(v_Length, Value(0.42))); if (!Truthy(l_)) return l_; return CallMethod(v_Bake, K_QueryStruck, {Div(P2{(Add(P2{GetIndex(P2{Call(v_P, Value(), Args()), Mul(v_A, Value(3.0))}), GetIndex(P2{Call(v_P, Value(), Args()), Mul(v_B, Value(3.0))})})), Value(2.0)})}); }()); }());
return Value();
});
Value v_Middle = MakeFn([=](const Value& Self_, Args A_) mutable -> Value {
Value v_A = A_[0];
Value v_B = A_[1];
Value v_Key = Add(P2{Mul(P2{Math_min({v_A, v_B}), Value(4194304.0)}), Math_max({v_A, v_B})});
Value v_Known = CallMethod(v_Midpoints, K_get, {v_Key});
if (!SEq(v_Known, Value())) {
return v_Known;
}
Value v_Mean = MakeFn([=](const Value& Self_, Args A_) mutable -> Value {
Value v_Source = A_[0];
Value v_K = A_[1];
return Div((Add(GetIndex(v_Source, Add(Mul(v_A, Value(3.0)), v_K)), GetIndex(v_Source, Add(Mul(v_B, Value(3.0)), v_K)))), Value(2.0));
return Value();
});
Value t8_ = MakeArray({Get(This, K_Normal), Get(This, K_Rest)});
Value v_N = GetIndex(t8_, Value(0.0));
Value v_R = GetIndex(t8_, Value(1.0));
Value v_V = CallMethod(This, K_PlacedVertex, {Call(v_Mean, Value(), {Call(v_P, Value(), Args()), Value(0.0)}), Call(v_Mean, Value(), {Call(v_P, Value(), Args()), Value(1.0)}), Call(v_Mean, Value(), {Call(v_P, Value(), Args()), Value(2.0)}), Call(v_Mean, Value(), {v_N, Value(0.0)}), Call(v_Mean, Value(), {v_N, Value(1.0)}), Call(v_Mean, Value(), {v_N, Value(2.0)}), Call(v_Mean, Value(), {v_R, Value(0.0)}), Call(v_Mean, Value(), {v_R, Value(1.0)}), Call(v_Mean, Value(), {v_R, Value(2.0)})});
{
Value t9_ = Iter(MakeArray({Get(This, K_Tint), Get(This, K_Finishing), Get(This, K_Damage)}));
for (size_t t10_ = 0u; t10_ < Length(t9_); ++t10_) {
Value v_Channel = ElementAt(t9_, t10_);
{
Value v_K = Value(0.0);
for (; Lt(v_K, Value(4.0)); PostAdd(v_K, 1.0)) {
SetIndex(P3{v_Channel, Add(Mul(v_V, Value(4.0)), v_K), GetIndex(v_Channel, Add(Mul(v_A, Value(4.0)), v_K))});
}
}
}
}
CallMethod(v_Midpoints, K_set, {v_Key, v_V});
return v_V;
return Value();
});
Value v_Pending = Array_from({CallMethod(Get(This, K_Index), K_subarray, {v_IndexStart, Get(This, K_IndexCount)})});
Value v_Kept = MakeArray(Args());
while (Truthy(Get(v_Pending, K_length))) {
{
Value v_C = CallMethod(v_Pending, K_pop, Args());
Value v_B = CallMethod(v_Pending, K_pop, Args());
Value v_A = CallMethod(v_Pending, K_pop, Args());
Value t11_ = MakeArray({Call(v_Span, Value(), {v_A, v_B}), Call(v_Span, Value(), {v_B, v_C}), Call(v_Span, Value(), {v_C, v_A})});
Value v_Lab = GetIndex(t11_, Value(0.0));
Value v_Lbc = GetIndex(t11_, Value(1.0));
Value v_Lca = GetIndex(t11_, Value(2.0));
Value v_Longest = Math_max({v_Lab, v_Lbc, v_Lca});
if ((SEq(v_Longest, v_Lab) && Truthy(Call(v_Splits, Value(), {v_A, v_B, v_Lab})))) {
{
Value v_M = Call(v_Middle, Value(), {v_A, v_B});
CallMethod(v_Pending, K_push, {v_A, v_M, v_C, v_M, v_B, v_C});
}
} else {
if ((SEq(v_Longest, v_Lbc) && Truthy(Call(v_Splits, Value(), {v_B, v_C, v_Lbc})))) {
{
Value v_M = Call(v_Middle, Value(), {v_B, v_C});
CallMethod(v_Pending, K_push, {v_A, v_B, v_M, v_A, v_M, v_C});
}
} else {
if ((SEq(v_Longest, v_Lca) && Truthy(Call(v_Splits, Value(), {v_C, v_A, v_Lca})))) {
{
Value v_M = Call(v_Middle, Value(), {v_C, v_A});
CallMethod(v_Pending, K_push, {v_A, v_B, v_M, v_M, v_B, v_C});
}
} else {
CallMethod(v_Kept, K_push, {v_A, v_B, v_C});
}
}
}
}
}
if (Gt(Add(v_IndexStart, Get(v_Kept, K_length)), Get(Get(This, K_Index), K_length))) {
{
Value v_Wider = NewTyped(TypedKind::Uint32, {Mul((Add(v_IndexStart, Get(v_Kept, K_length))), Value(2.0))});
CallMethod(v_Wider, K_set, {CallMethod(Get(This, K_Index), K_subarray, {Value(0.0), v_IndexStart})});
Set(This, K_Index, v_Wider);
}
}
CallMethod(Get(This, K_Index), K_set, {v_Kept, v_IndexStart});
Set(This, K_IndexCount, Add(v_IndexStart, Get(v_Kept, K_length)));
return Value();
})},
{K_DeformFrom, MakeFn([=](const Value& This, Args A_) mutable -> Value {
Value v_Start = A_[0];
Value v_IndexStart = A_[1];
Value v_Bake = A_[2];
CallMethod(This, K_RefineLongEdges, {v_IndexStart, v_Bake});
Value v_Out = NewTyped(TypedKind::Float64, {Value(5.0)});
Value v_Previous = CallMethod(Get(This, K_Position), K_slice, {Mul(v_Start, Value(3.0)), Mul(Get(This, K_VertexCount), Value(3.0))});
{
Value v_I = v_Start;
for (; Lt(v_I, Get(This, K_VertexCount)); PostAdd(v_I, 1.0)) {
{
Value v_K = Mul(v_I, Value(3.0));
CallMethod(v_Bake, K_Displace, {GetIndex(Get(This, K_Rest), v_K), GetIndex(Get(This, K_Rest), Add(v_K, Value(1.0))), GetIndex(Get(This, K_Rest), Add(v_K, Value(2.0))), v_Out, Value(false)});
([&]() -> Value { Value o_ = Get(This, K_Position); Value i_ = v_K; Value r_ = Add(P2{GetIndex(o_, i_), GetIndex(v_Out, Value(0.0))}); SetIndex(o_, i_, r_); return r_; }());
([&]() -> Value { Value o_ = Get(This, K_Position); Value i_ = Add(v_K, Value(1.0)); Value r_ = Add(P2{GetIndex(o_, i_), GetIndex(v_Out, Value(1.0))}); SetIndex(o_, i_, r_); return r_; }());
([&]() -> Value { Value o_ = Get(This, K_Position); Value i_ = Add(v_K, Value(2.0)); Value r_ = Add(P2{GetIndex(o_, i_), GetIndex(v_Out, Value(2.0))}); SetIndex(o_, i_, r_); return r_; }());
SetIndex(P3{Get(This, K_Damage), Mul(v_I, Value(4.0)), Math_min({Value(255.0), Mul(GetIndex(v_Out, Value(3.0)), Value(255.0))})});
}
}
}
Value v_Shift = NewTyped(TypedKind::Float32, {Get(v_Previous, K_length)});
Value v_Face = MakeFn([=](const Value& Self_, Args A_) mutable -> Value {
Value v_P = A_[0];
Value v_A = A_[1];
Value v_B = A_[2];
Value v_C = A_[3];
Value v_Ux = Sub(GetIndex(v_P, v_B), GetIndex(v_P, v_A));
Value v_Uy = Sub(GetIndex(v_P, Add(v_B, Value(1.0))), GetIndex(v_P, Add(v_A, Value(1.0))));
Value v_Uz = Sub(GetIndex(v_P, Add(v_B, Value(2.0))), GetIndex(v_P, Add(v_A, Value(2.0))));
Value v_Vx = Sub(GetIndex(v_P, v_C), GetIndex(v_P, v_A));
Value v_Vy = Sub(GetIndex(v_P, Add(v_C, Value(1.0))), GetIndex(v_P, Add(v_A, Value(1.0))));
Value v_Vz = Sub(GetIndex(v_P, Add(v_C, Value(2.0))), GetIndex(v_P, Add(v_A, Value(2.0))));
Value v_Nx = Sub(Mul(v_Uy, v_Vz), Mul(v_Uz, v_Vy));
Value v_Ny = Sub(Mul(v_Uz, v_Vx), Mul(v_Ux, v_Vz));
Value v_Nz = Sub(Mul(v_Ux, v_Vy), Mul(v_Uy, v_Vx));
Value v_L = ([&]() -> Value { Value l_ = Math_hypot({v_Nx, v_Ny, v_Nz}); if (Truthy(l_)) return l_; return Value(1.0); }());
return MakeArray({Div(v_Nx, v_L), Div(v_Ny, v_L), Div(v_Nz, v_L)});
return Value();
});
Value v_Count = NewTyped(TypedKind::Uint16, {Sub(Get(This, K_VertexCount), v_Start)});
{
Value v_T = v_IndexStart;
for (; Lt(v_T, Get(This, K_IndexCount)); (v_T = Add(P2{v_T, Value(3.0)}))) {
{
Value v_A = GetIndex(Get(This, K_Index), v_T);
Value v_B = GetIndex(Get(This, K_Index), Add(v_T, Value(1.0)));
Value v_C = GetIndex(Get(This, K_Index), Add(v_T, Value(2.0)));
Value v_Before = Call(v_Face, Value(), {v_Previous, Mul((Sub(v_A, v_Start)), Value(3.0)), Mul((Sub(v_B, v_Start)), Value(3.0)), Mul((Sub(v_C, v_Start)), Value(3.0))});
Value v_After = Call(v_Face, Value(), {Get(This, K_Position), Mul(v_A, Value(3.0)), Mul(v_B, Value(3.0)), Mul(v_C, Value(3.0))});
{
Value t12_ = Iter(MakeArray({Sub(v_A, v_Start), Sub(v_B, v_Start), Sub(v_C, v_Start)}));
for (size_t t13_ = 0u; t13_ < Length(t12_); ++t13_) {
Value v_V = ElementAt(t12_, t13_);
{
([&]() -> Value { Value o_ = v_Count; Value i_ = v_V; double old_ = ToNum(GetIndex(o_, i_)); SetIndex(o_, i_, Value(old_ + 1.0)); return Value(old_); }());
{
Value v_K = Value(0.0);
for (; Lt(v_K, Value(3.0)); PostAdd(v_K, 1.0)) {
([&]() -> Value { Value o_ = v_Shift; Value i_ = Add(Mul(v_V, Value(3.0)), v_K); Value r_ = Add(P2{GetIndex(o_, i_), Sub(GetIndex(v_After, v_K), GetIndex(v_Before, v_K))}); SetIndex(o_, i_, r_); return r_; }());
}
}
}
}
}
}
}
}
{
Value v_I = Value(0.0);
for (; Lt(v_I, Get(v_Count, K_length)); PostAdd(v_I, 1.0)) {
{
if (!Truthy(GetIndex(v_Count, v_I))) {
continue;
}
Value v_K = Mul((Add(v_I, v_Start)), Value(3.0));
Value v_Nx = Add(GetIndex(Get(This, K_Normal), v_K), Div(GetIndex(v_Shift, Mul(v_I, Value(3.0))), GetIndex(v_Count, v_I)));
Value v_Ny = Add(GetIndex(Get(This, K_Normal), Add(v_K, Value(1.0))), Div(GetIndex(v_Shift, Add(Mul(v_I, Value(3.0)), Value(1.0))), GetIndex(v_Count, v_I)));
Value v_Nz = Add(GetIndex(Get(This, K_Normal), Add(v_K, Value(2.0))), Div(GetIndex(v_Shift, Add(Mul(v_I, Value(3.0)), Value(2.0))), GetIndex(v_Count, v_I)));
Value v_L = ([&]() -> Value { Value l_ = Math_hypot({v_Nx, v_Ny, v_Nz}); if (Truthy(l_)) return l_; return Value(1.0); }());
SetIndex(P3{Get(This, K_Normal), v_K, Div(v_Nx, v_L)});
SetIndex(P3{Get(This, K_Normal), Add(v_K, Value(1.0)), Div(v_Ny, v_L)});
SetIndex(P3{Get(This, K_Normal), Add(v_K, Value(2.0)), Div(v_Nz, v_L)});
}
}
}
return Value();
})},
{K_Finalize, MakeFn([=](const Value& This, Args A_) mutable -> Value {
Value v_Normal = NewTyped(TypedKind::Int16, {Mul(Get(This, K_VertexCount), Value(4.0))});
{
Value v_I = Value(0.0);
for (; Lt(v_I, Get(This, K_VertexCount)); PostAdd(v_I, 1.0)) {
{
Value v_K = Value(0.0);
for (; Lt(v_K, Value(3.0)); PostAdd(v_K, 1.0)) {
SetIndex(P3{v_Normal, Add(Mul(v_I, Value(4.0)), v_K), Math_round({Mul(GetIndex(Get(This, K_Normal), Add(Mul(v_I, Value(3.0)), v_K)), Value(32767.0))})});
}
}
}
}
return MakeObject({{K_Position, CallMethod(Get(This, K_Position), K_slice, {Value(0.0), Mul(Get(This, K_VertexCount), Value(3.0))})}, {K_Normal, v_Normal}, {K_Rest, CallMethod(Get(This, K_Rest), K_slice, {Value(0.0), Mul(Get(This, K_VertexCount), Value(3.0))})}, {K_Tint, CallMethod(Get(This, K_Tint), K_slice, {Value(0.0), Mul(Get(This, K_VertexCount), Value(4.0))})}, {K_Finishing, CallMethod(Get(This, K_Finishing), K_slice, {Value(0.0), Mul(Get(This, K_VertexCount), Value(4.0))})}, {K_Damage, CallMethod(Get(This, K_Damage), K_slice, {Value(0.0), Mul(Get(This, K_VertexCount), Value(4.0))})}, {K_Index, CallMethod(Get(This, K_Index), K_slice, {Value(0.0), Get(This, K_IndexCount)})}});
return Value();
})}});
g_Mirrored = MakeFn([=](const Value& Self_, Args A_) mutable -> Value {
Value v_Half = A_[0];
return MakeArray(SpreadList({{v_Half, true}, {CallMethod(MethodCall{CallMethod(MakeArray(SpreadList({{v_Half, true}})), K_reverse, Args()), K_map, {MakeFn([=](const Value& Self_, Args A_) mutable -> Value {
Value t18_ = A_[0];
Value v_X = GetIndex(t18_, Value(0.0));
Value v_Y = GetIndex(t18_, Value(1.0));
Value v_R = GetIndex(t18_, Value(2.0));
return MakeArray({Neg(v_X), v_Y, v_R});
return Value();
})}}), true}}));
return Value();
});
g_ModernChassis = MakeFn([=](const Value& Self_, Args A_) mutable -> Value {
Value v_A = A_[0];
Value v_D = A_[1];
Value v_Paint = A_[2];
Value v_Secondary = A_[3];
Value v_Z = A_[4];
if (IsUndef(v_Z)) v_Z = Value(1.02);
Value v_W = GetIndex(Get(v_D, K_Axles), Value(1.0));
F_SideCasting(Value(), {v_A, CallMethod(MethodCall{Call(g_Mirrored, Value(), {MakeArray({MakeArray({Add(v_W, Value(0.2)), Value(0.62), Value(0.05)}), MakeArray({Add(v_W, Value(0.2)), Value(0.76), Value(0.05)}), MakeArray({Sub(v_W, Value(0.18)), Value(0.79), Value(0.12)}), MakeArray({Value(0.62), Value(0.62), Value(0.16)}), MakeArray({Value(0.36), Value(0.56), Value(0.1)})})}), K_concat, {CallMethod(MethodCall{CallMethod(MethodCall{Call(g_Mirrored, Value(), {MakeArray({MakeArray({Value(0.36), Value(0.4), Value(0.1)}), MakeArray({Value(0.66), Value(0.44), Value(0.15)}), MakeArray({Sub(v_W, Value(0.3)), Value(0.6), Value(0.12)})})}), K_reverse, Args()}), K_map, {MakeFn([=](const Value& Self_, Args A_) mutable -> Value {
Value v_C = A_[0];
return v_C;
return Value();
})}})}}), MakeArray(Args()), v_Z, Value(0.17), v_Paint, Value(0.022)});
F_Transom(Value(), {v_A, Value(0.53), v_Z, Value(0.42), Value(0.24), v_Paint});
{
Value t36_ = Iter(Get(v_D, K_Axles));
for (size_t t37_ = 0u; t37_ < Length(t36_); ++t37_) {
Value v_X = ElementAt(t36_, t37_);
{
F_BothSides(Value(), {MakeFn([=](const Value& Self_, Args A_) mutable -> Value {
Value v_Side = A_[0];
Set(v_A, K_Finish, Get(g_Finishes, K_CastSteel));
Value v_Lead = (Gt(v_X, Value(0.0)) ? Value(Neg(Value(1.0))) : Value(Value(1.0)));
CallMethod(v_A, K_Prism, {F_FilletOutline(Value(), {MakeArray({MakeArray({Sub(v_X, Value(0.17)), Sub(Get(v_D, K_Radius), Value(0.15)), Value(0.06)}), MakeArray({Add(v_X, Value(0.17)), Sub(Get(v_D, K_Radius), Value(0.15)), Value(0.06)}), MakeArray({Add(v_X, Value(0.17)), Add(Get(v_D, K_Radius), Value(0.12)), Value(0.05)}), MakeArray({Sub(v_X, Value(0.17)), Add(Get(v_D, K_Radius), Value(0.12)), Value(0.05)})}), Value(4.0)}), MakeArray(Args()), Mul(v_Side, (Sub(v_Z, Value(0.12)))), Mul(v_Side, (Add(v_Z, Value(0.1)))), Value(0.02)});
CallMethod(v_A, K_Cylinder, {MakeArray({Add(v_X, Mul(v_Lead, Value(0.12))), Sub(Get(v_D, K_Radius), Value(0.02)), Mul(v_Side, v_Z)}), MakeArray({Add(v_X, Mul(v_Lead, Value(0.5))), Add(Get(v_D, K_Radius), Value(0.02)), Mul(v_Side, v_Z)}), Value(0.055), Value(12.0)});
F_BearingCap(Value(), {v_A, v_X, Get(v_D, K_Radius), Mul(v_Side, (Add(v_Z, Value(0.1)))), v_Side, Value(0.115), Get(g_Finishes, K_TruckPaint)});
F_CoilNest(Value(), {v_A, v_X, Add(Get(v_D, K_Radius), Value(0.14)), Mul(v_Side, v_Z), Value(0.1), Sub(Value(0.62), Get(v_D, K_Radius)), Get(g_Finishes, K_BlackEnamel)});
F_Damper(Value(), {v_A, MakeArray({Sub(v_X, Mul(v_Lead, Value(0.2))), Sub(Get(v_D, K_Radius), Value(0.06)), Mul(v_Side, (Add(v_Z, Value(0.05))))}), MakeArray({Sub(v_X, Mul(v_Lead, Value(0.2))), Value(0.72), Mul(v_Side, (Add(v_Z, Value(0.05))))}), Value(0.032)});
Set(v_A, K_Finish, Get(g_Finishes, K_CastSteel));
CallMethod(v_A, K_Box, {Add(v_X, Mul(v_Lead, (Sub(Get(v_D, K_Radius), Value(0.05))))), Add(Get(v_D, K_Radius), Value(0.18)), Mul(v_Side, Value(0.3)), Value(0.2), Value(0.18), Value(0.16), Value(0.03)});
return Value();
})});
}
}
}
F_BothSides(Value(), {MakeFn([=](const Value& Self_, Args A_) mutable -> Value {
Value v_Side = A_[0];
if (SEq(v_Secondary, S_13)) {
F_AirSpring(Value(), {v_A, Value(0.0), Value(0.68), Mul(v_Side, v_Z), Value(0.27)});
} else {
{
Value t38_ = Iter(MakeArray({Neg(Value(0.19)), Value(0.19)}));
for (size_t t39_ = 0u; t39_ < Length(t38_); ++t39_) {
Value v_X = ElementAt(t38_, t39_);
F_CoilNest(Value(), {v_A, v_X, Value(0.6), Mul(v_Side, v_Z), Value(0.13), Value(0.32)});
}
}
}
F_Damper(Value(), {v_A, MakeArray({Neg(Value(0.95)), Value(0.83), Mul(v_Side, (Add(v_Z, Value(0.17))))}), MakeArray({Value(0.1), Value(0.86), Mul(v_Side, (Add(v_Z, Value(0.17))))}), Value(0.046)});
F_Damper(Value(), {v_A, MakeArray({Value(0.36), Value(0.5), Mul(v_Side, (Add(v_Z, Value(0.11))))}), MakeArray({Value(0.36), Value(0.9), Mul(v_Side, (Add(v_Z, Value(0.11))))}), Value(0.036)});
return Value();
})});
Set(v_A, K_Finish, Get(g_Finishes, K_Cable));
F_BothSides(Value(), {MakeFn([=](const Value& Self_, Args A_) mutable -> Value {
Value v_Side = A_[0];
return CallMethod(v_A, K_Tube, {MakeArray({MakeArray({Neg(v_W), Value(0.8), Mul(v_Side, Value(0.8))}), MakeArray({Neg(Value(0.5)), Value(0.7), Mul(v_Side, Value(0.78))}), MakeArray({Value(0.0), Value(0.72), Mul(v_Side, Value(0.74))}), MakeArray({Value(0.5), Value(0.7), Mul(v_Side, Value(0.78))}), MakeArray({v_W, Value(0.8), Mul(v_Side, Value(0.8))})}), Value(0.016), Value(6.0)});
return Value();
})});
F_SandPipes(Value(), {v_A, v_D});
return Value();
});
g_BogieDefinitions = MakeObject({{K_ArchBar, MakeObject({{K_Label, S_14}, {K_Axles, MakeArray({Neg(Value(0.84)), Value(0.84)})}, {K_Radius, Value(0.42)}, {K_WheelStyle, S_15}, {K_Discs, Value(false)}, {K_Construct, MakeFn([=](const Value& This, Args A_) mutable -> Value {
Value v_A = A_[0];
Value v_D = A_[1];
Set(v_A, K_Finish, Get(g_Finishes, K_CastSteel));
F_BothSides(Value(), {MakeFn([=](const Value& Self_, Args A_) mutable -> Value {
Value v_Side = A_[0];
Value v_Z = Mul(v_Side, Value(1.0));
F_Strap(Value(), {v_A, MakeArray({MakeArray({Neg(Value(1.05)), Value(0.6)}), MakeArray({Neg(Value(0.62)), Value(0.61)}), MakeArray({Neg(Value(0.3)), Value(0.76)}), MakeArray({Value(0.3), Value(0.76)}), MakeArray({Value(0.62), Value(0.61)}), MakeArray({Value(1.05), Value(0.6)})}), Value(0.034), v_Z, Value(0.11)});
F_Strap(Value(), {v_A, MakeArray({MakeArray({Neg(Value(1.05)), Value(0.56)}), MakeArray({Neg(Value(0.62)), Value(0.56)}), MakeArray({Neg(Value(0.3)), Value(0.3)}), MakeArray({Value(0.3), Value(0.3)}), MakeArray({Value(0.62), Value(0.56)}), MakeArray({Value(1.05), Value(0.56)})}), Value(0.034), v_Z, Value(0.11)});
F_Strap(Value(), {v_A, MakeArray({MakeArray({Neg(Value(1.05)), Value(0.25)}), MakeArray({Neg(Value(0.6)), Value(0.245)}), MakeArray({Value(0.6), Value(0.245)}), MakeArray({Value(1.05), Value(0.25)})}), Value(0.026), v_Z, Value(0.1)});
{
Value t40_ = Iter(MakeArray({Neg(Value(0.27)), Value(0.27)}));
for (size_t t41_ = 0u; t41_ < Length(t40_); ++t41_) {
Value v_X = ElementAt(t40_, t41_);
CallMethod(v_A, K_Cylinder, {MakeArray({v_X, Value(0.22), v_Z}), MakeArray({v_X, Value(0.8), v_Z}), Value(0.021), Value(9.0)});
}
}
{
Value t42_ = Iter(MakeArray({Neg(Value(1.0)), Neg(Value(0.68)), Value(0.68), Value(1.0)}));
for (size_t t43_ = 0u; t43_ < Length(t42_); ++t43_) {
Value v_X = ElementAt(t42_, t43_);
CallMethod(v_A, K_Cylinder, {MakeArray({v_X, Value(0.22), v_Z}), MakeArray({v_X, Value(0.64), v_Z}), Value(0.015), Value(8.0)});
}
}
{
Value t44_ = Iter(Get(v_D, K_Axles));
for (size_t t45_ = 0u; t45_ < Length(t44_); ++t45_) {
Value v_X = ElementAt(t44_, t45_);
F_JournalBox(Value(), {v_A, v_X, Value(0.42), v_Z, v_Side});
}
}
{
Value t46_ = Iter(MakeArray({Neg(Value(0.13)), Value(0.13)}));
for (size_t t47_ = 0u; t47_ < Length(t46_); ++t47_) {
Value v_X = ElementAt(t46_, t47_);
F_CoilNest(Value(), {v_A, v_X, Value(0.335), v_Z, Value(0.085), Value(0.21)});
}
}
Set(v_A, K_Finish, Get(g_Finishes, K_CastSteel));
return Value();
})});
F_Transom(Value(), {v_A, Value(0.63), Value(1.12), Value(0.3), Value(0.13), Get(g_Finishes, K_CastSteel)});
CallMethod(v_A, K_Box, {Value(0.0), Value(0.32), Value(0.0), Value(0.32), Value(0.05), Value(1.9)});
F_BrakeBlocks(Value(), {v_A, v_D, Value(false)});
return Value();
})}})}, {K_ThreePieceFreight, MakeObject({{K_Label, S_16}, {K_Axles, MakeArray({Neg(Value(0.89)), Value(0.89)})}, {K_Radius, Value(0.42)}, {K_WheelStyle, S_12}, {K_Discs, Value(false)}, {K_Construct, MakeFn([=](const Value& This, Args A_) mutable -> Value {
Value v_A = A_[0];
Value v_D = A_[1];
F_SideCasting(Value(), {v_A, MakeArray({MakeArray({Neg(Value(1.1)), Value(0.5), Value(0.04)}), MakeArray({Neg(Value(1.08)), Value(0.64), Value(0.06)}), MakeArray({Neg(Value(0.78)), Value(0.69), Value(0.08)}), MakeArray({Neg(Value(0.42)), Value(0.79), Value(0.08)}), MakeArray({Value(0.42), Value(0.79), Value(0.08)}), MakeArray({Value(0.78), Value(0.69), Value(0.08)}), MakeArray({Value(1.08), Value(0.64), Value(0.06)}), MakeArray({Value(1.1), Value(0.5), Value(0.04)}), MakeArray({Value(1.02), Value(0.5), Value(0.02)}), MakeArray({Value(1.0), Value(0.55), Value(0.02)}), MakeArray({Value(0.78), Value(0.55), Value(0.02)}), MakeArray({Value(0.72), Value(0.48), Value(0.05)}), MakeArray({Value(0.36), Value(0.22), Value(0.1)}), MakeArray({Neg(Value(0.36)), Value(0.22), Value(0.1)}), MakeArray({Neg(Value(0.72)), Value(0.48), Value(0.05)}), MakeArray({Neg(Value(0.78)), Value(0.55), Value(0.02)}), MakeArray({Neg(Value(1.0)), Value(0.55), Value(0.02)}), MakeArray({Neg(Value(1.02)), Value(0.5), Value(0.02)})}), MakeArray({MakeArray({MakeArray({Neg(Value(0.66)), Value(0.58), Value(0.03)}), MakeArray({Neg(Value(0.38)), Value(0.68), Value(0.03)}), MakeArray({Neg(Value(0.38)), Value(0.36), Value(0.05)})}), MakeArray({MakeArray({Value(0.66), Value(0.58), Value(0.03)}), MakeArray({Value(0.38), Value(0.36), Value(0.05)}), MakeArray({Value(0.38), Value(0.68), Value(0.03)})}), MakeArray({MakeArray({Neg(Value(0.27)), Value(0.33), Value(0.03)}), MakeArray({Value(0.27), Value(0.33), Value(0.03)}), MakeArray({Value(0.27), Value(0.69), Value(0.03)}), MakeArray({Neg(Value(0.27)), Value(0.69), Value(0.03)})})}), Value(1.0), Value(0.15), Get(g_Finishes, K_CastSteel), Value(0.024)});
F_Transom(Value(), {v_A, Value(0.62), Value(1.12), Value(0.34), Value(0.13), Get(g_Finishes, K_CastSteel)});
F_BothSides(Value(), {MakeFn([=](const Value& Self_, Args A_) mutable -> Value {
Value v_Side = A_[0];
{
Value t48_ = Iter(MakeArray({Neg(Value(0.17)), Value(0.0), Value(0.17)}));
for (size_t t49_ = 0u; t49_ < Length(t48_); ++t49_) {
Value v_X = ElementAt(t48_, t49_);
F_CoilNest(Value(), {v_A, v_X, Value(0.352), Mul(v_Side, Value(1.0)), Value(0.075), Value(0.195)});
}
}
{
Value t50_ = Iter(Get(v_D, K_Axles));
for (size_t t51_ = 0u; t51_ < Length(t50_); ++t51_) {
Value v_X = ElementAt(t50_, t51_);
F_BearingCap(Value(), {v_A, v_X, Get(v_D, K_Radius), Mul(v_Side, Value(0.98)), v_Side, Value(0.105), Get(g_Finishes, K_DarkSteel)});
}
}
return Value();
})});
F_BrakeBlocks(Value(), {v_A, v_D, Value(false)});
return Value();
})}})}, {K_Y25Freight, MakeObject({{K_Label, S_17}, {K_Axles, MakeArray({Neg(Value(0.9)), Value(0.9)})}, {K_Radius, Value(0.46)}, {K_WheelStyle, S_12}, {K_Discs, Value(false)}, {K_Construct, MakeFn([=](const Value& This, Args A_) mutable -> Value {
Value v_A = A_[0];
Value v_D = A_[1];
F_SideCasting(Value(), {v_A, CallMethod(MethodCall{Call(g_Mirrored, Value(), {MakeArray({MakeArray({Value(1.3), Value(0.6), Value(0.05)}), MakeArray({Value(1.3), Value(0.75), Value(0.06)}), MakeArray({Value(0.64), Value(0.76), Value(0.1)}), MakeArray({Value(0.42), Value(0.68), Value(0.1)})})}), K_concat, {CallMethod(MethodCall{Call(g_Mirrored, Value(), {MakeArray({MakeArray({Value(0.36), Value(0.42), Value(0.08)}), MakeArray({Value(0.56), Value(0.54), Value(0.1)}), MakeArray({Value(0.66), Value(0.62), Value(0.05)})})}), K_reverse, Args()})}}), MakeArray(Args()), Value(1.0), Value(0.13), Get(g_Finishes, K_CastSteel), Value(0.02)});
F_Transom(Value(), {v_A, Value(0.58), Value(1.05), Value(0.44), Value(0.24), Get(g_Finishes, K_CastSteel)});
{
Value t52_ = Iter(Get(v_D, K_Axles));
for (size_t t53_ = 0u; t53_ < Length(t52_); ++t53_) {
Value v_X = ElementAt(t52_, t53_);
{
F_BothSides(Value(), {MakeFn([=](const Value& Self_, Args A_) mutable -> Value {
Value v_Side = A_[0];
{
Value t54_ = Iter(MakeArray({Neg(Value(0.24)), Value(0.24)}));
for (size_t t55_ = 0u; t55_ < Length(t54_); ++t55_) {
Value v_Lead = ElementAt(t54_, t55_);
F_CoilNest(Value(), {v_A, Add(v_X, v_Lead), Value(0.375), Mul(v_Side, Value(1.0)), Value(0.078), Value(0.215)});
}
}
Set(v_A, K_Finish, Get(g_Finishes, K_CastSteel));
CallMethod(v_A, K_Box, {v_X, Value(0.36), Mul(v_Side, Value(1.0)), Value(0.66), Value(0.035), Value(0.17)});
CallMethod(v_A, K_Box, {v_X, Value(0.48), Mul(v_Side, Value(1.0)), Value(0.27), Value(0.25), Value(0.19), Value(0.03)});
F_BearingCap(Value(), {v_A, v_X, Get(v_D, K_Radius), Mul(v_Side, Value(1.07)), v_Side, Value(0.112), Get(g_Finishes, K_TruckPaint)});
return Value();
})});
}
}
}
F_BrakeBlocks(Value(), {v_A, v_D});
Set(v_A, K_Finish, Get(g_Finishes, K_CastSteel));
{
Value t56_ = Iter(MakeArray({Neg(Value(1.36)), Value(1.36)}));
for (size_t t57_ = 0u; t57_ < Length(t56_); ++t57_) {
Value v_Lead = ElementAt(t56_, t57_);
CallMethod(v_A, K_Box, {v_Lead, Value(0.66), Value(0.0), Value(0.1), Value(0.12), Value(2.0), Value(0.02)});
}
}
return Value();
})}})}, {K_EqualizerPassenger, MakeObject({{K_Label, S_18}, {K_Axles, MakeArray({Neg(Value(1.22)), Value(1.22)})}, {K_Radius, Value(0.46)}, {K_WheelStyle, S_12}, {K_Discs, Value(false)}, {K_Construct, MakeFn([=](const Value& This, Args A_) mutable -> Value {
Value v_A = A_[0];
Value v_D = A_[1];
F_ConstructEqualizer(Value(), {v_A, v_D});
return Value();
})}})}, {K_SixWheelHeavyweight, MakeObject({{K_Label, S_19}, {K_Axles, MakeArray({Neg(Value(1.68)), Value(0.0), Value(1.68)})}, {K_Radius, Value(0.46)}, {K_WheelStyle, S_12}, {K_Discs, Value(false)}, {K_Construct, MakeFn([=](const Value& This, Args A_) mutable -> Value {
Value v_A = A_[0];
Value v_D = A_[1];
F_ConstructEqualizer(Value(), {v_A, v_D});
return Value();
})}})}, {K_CoilSprungExpress, MakeObject({{K_Label, S_20}, {K_Axles, MakeArray({Neg(Value(1.25)), Value(1.25)})}, {K_Radius, Value(0.47)}, {K_WheelStyle, S_12}, {K_Discs, Value(false)}, {K_Construct, MakeFn([=](const Value& This, Args A_) mutable -> Value {
Value v_A = A_[0];
Value v_D = A_[1];
Call(g_ModernChassis, Value(), {v_A, v_D, Get(g_Finishes, K_BlackEnamel), S_21});
F_BrakeBlocks(Value(), {v_A, v_D});
return Value();
})}})}, {K_AirSprungHighSpeed, MakeObject({{K_Label, S_22}, {K_Axles, MakeArray({Neg(Value(1.3)), Value(1.3)})}, {K_Radius, Value(0.46)}, {K_WheelStyle, S_12}, {K_Discs, Value(true)}, {K_Construct, MakeFn([=](const Value& This, Args A_) mutable -> Value {
Value v_A = A_[0];
Value v_D = A_[1];
Call(g_ModernChassis, Value(), {v_A, v_D, Get(g_Finishes, K_TruckPaint), S_13});
F_TractionMotors(Value(), {v_A, v_D});
return Value();
})}})}, {K_InboardMetro, MakeObject({{K_Label, S_23}, {K_Axles, MakeArray({Neg(Value(1.05)), Value(1.05)})}, {K_Radius, Value(0.42)}, {K_WheelStyle, S_12}, {K_Discs, Value(true)}, {K_Construct, MakeFn([=](const Value& This, Args A_) mutable -> Value {
Value v_A = A_[0];
Value v_D = A_[1];
Call(g_ModernChassis, Value(), {v_A, v_D, Get(g_Finishes, K_TruckPaint), S_13, Value(0.53)});
F_TractionMotors(Value(), {v_A, v_D});
Set(v_A, K_Finish, Get(g_Finishes, K_SignalRed));
F_BothSides(Value(), {MakeFn([=](const Value& Self_, Args A_) mutable -> Value {
Value v_Side = A_[0];
return CallMethod(v_A, K_Box, {Value(0.0), Value(0.2), Mul(v_Side, Value(1.12)), Value(0.5), Value(0.05), Value(0.09)});
return Value();
})});
Set(v_A, K_Finish, Get(g_Finishes, K_CastSteel));
F_BothSides(Value(), {MakeFn([=](const Value& Self_, Args A_) mutable -> Value {
Value v_Side = A_[0];
return CallMethod(v_A, K_Box, {Value(0.0), Value(0.36), Mul(v_Side, Value(0.98)), Value(0.32), Value(0.26), Value(0.12), Value(0.02)});
return Value();
})});
return Value();
})}})}, {K_DieselSwingHanger, MakeObject({{K_Label, S_24}, {K_Axles, MakeArray({Neg(Value(1.37)), Value(1.37)})}, {K_Radius, Value(0.51)}, {K_WheelStyle, S_12}, {K_Discs, Value(false)}, {K_Construct, MakeFn([=](const Value& This, Args A_) mutable -> Value {
Value v_A = A_[0];
Value v_D = A_[1];
F_SideCasting(Value(), {v_A, CallMethod(MethodCall{Call(g_Mirrored, Value(), {MakeArray({MakeArray({Value(1.86), Value(0.62), Value(0.05)}), MakeArray({Value(1.86), Value(0.86), Value(0.08)}), MakeArray({Value(1.08), Value(0.88), Value(0.1)}), MakeArray({Value(0.84), Value(0.72), Value(0.16)})})}), K_concat, {CallMethod(MethodCall{Call(g_Mirrored, Value(), {MakeArray({MakeArray({Value(0.8), Value(0.4), Value(0.12)}), MakeArray({Value(1.02), Value(0.58), Value(0.12)}), MakeArray({Value(1.12), Value(0.42), Value(0.04)}), MakeArray({Value(1.62), Value(0.42), Value(0.04)}), MakeArray({Value(1.62), Value(0.62), Value(0.05)})})}), K_reverse, Args()})}}), MakeArray({CallMethod(MethodCall{Call(g_Mirrored, Value(), {MakeArray({MakeArray({Value(0.56), Value(0.62), Value(0.04)}), MakeArray({Value(0.5), Value(0.48), Value(0.05)})})}), K_slice, Args()})}), Value(1.06), Value(0.16), Get(g_Finishes, K_CastSteel), Value(0.024)});
F_Transom(Value(), {v_A, Value(0.72), Value(1.24), Value(0.5), Value(0.2), Get(g_Finishes, K_CastSteel)});
F_BothSides(Value(), {MakeFn([=](const Value& Self_, Args A_) mutable -> Value {
Value v_Side = A_[0];
F_LeafSpring(Value(), {v_A, Value(0.0), Value(0.44), Mul(v_Side, Value(1.2)), Value(0.98), Value(0.09), Value(8.0), Value(0.1)});
Set(v_A, K_Finish, Get(g_Finishes, K_CastSteel));
{
Value t58_ = Iter(MakeArray({Neg(Value(0.52)), Value(0.52)}));
for (size_t t59_ = 0u; t59_ < Length(t58_); ++t59_) {
Value v_X = ElementAt(t58_, t59_);
CallMethod(v_A, K_Cylinder, {MakeArray({v_X, Value(0.5), Mul(v_Side, Value(1.2))}), MakeArray({v_X, Value(0.84), Mul(v_Side, Value(1.2))}), Value(0.028), Value(10.0)});
}
}
{
Value t60_ = Iter(Get(v_D, K_Axles));
for (size_t t61_ = 0u; t61_ < Length(t60_); ++t61_) {
Value v_X = ElementAt(t60_, t61_);
{
F_JournalBox(Value(), {v_A, v_X, Get(v_D, K_Radius), Mul(v_Side, Value(1.08)), v_Side});
{
Value t62_ = Iter(MakeArray({Neg(Value(0.24)), Value(0.24)}));
for (size_t t63_ = 0u; t63_ < Length(t62_); ++t63_) {
Value v_Lead = ElementAt(t62_, t63_);
F_CoilNest(Value(), {v_A, Add(v_X, v_Lead), Value(0.62), Mul(v_Side, Value(1.06)), Value(0.07), Value(0.17)});
}
}
Set(v_A, K_Finish, Get(g_Finishes, K_DarkSteel));
CallMethod(v_A, K_Cylinder, {MakeArray({Sub(v_X, Value(0.22)), Value(0.96), Mul(v_Side, Value(1.08))}), MakeArray({Add(v_X, Value(0.12)), Value(0.96), Mul(v_Side, Value(1.08))}), Value(0.095), Value(16.0)});
}
}
}
return Value();
})});
F_BrakeBlocks(Value(), {v_A, v_D});
F_TractionMotors(Value(), {v_A, v_D});
F_SandPipes(Value(), {v_A, v_D});
return Value();
})}})}, {K_ElectricLocomotive, MakeObject({{K_Label, S_25}, {K_Axles, MakeArray({Neg(Value(1.4)), Value(1.4)})}, {K_Radius, Value(0.6)}, {K_WheelStyle, S_12}, {K_Discs, Value(false)}, {K_Construct, MakeFn([=](const Value& This, Args A_) mutable -> Value {
Value v_A = A_[0];
Value v_D = A_[1];
Call(g_ModernChassis, Value(), {v_A, v_D, Get(g_Finishes, K_TruckPaint), S_21, Value(1.06)});
F_TractionMotors(Value(), {v_A, v_D});
F_BrakeBlocks(Value(), {v_A, v_D});
return Value();
})}})}, {K_StreetcarResilient, MakeObject({{K_Label, S_26}, {K_Axles, MakeArray({Neg(Value(0.92)), Value(0.92)})}, {K_Radius, Value(0.33)}, {K_WheelStyle, S_12}, {K_Discs, Value(true)}, {K_Construct, MakeFn([=](const Value& This, Args A_) mutable -> Value {
Value v_A = A_[0];
Value v_D = A_[1];
F_SideCasting(Value(), {v_A, CallMethod(MethodCall{Call(g_Mirrored, Value(), {MakeArray({MakeArray({Value(1.16), Value(0.42), Value(0.05)}), MakeArray({Value(1.16), Value(0.54), Value(0.05)}), MakeArray({Value(0.7), Value(0.56), Value(0.08)}), MakeArray({Value(0.42), Value(0.46), Value(0.08)})})}), K_concat, {CallMethod(MethodCall{Call(g_Mirrored, Value(), {MakeArray({MakeArray({Value(0.4), Value(0.32), Value(0.06)}), MakeArray({Value(0.72), Value(0.42), Value(0.08)})})}), K_reverse, Args()})}}), MakeArray(Args()), Value(0.95), Value(0.12), Get(g_Finishes, K_TruckPaint), Value(0.016)});
F_Transom(Value(), {v_A, Value(0.42), Value(0.98), Value(0.32), Value(0.17), Get(g_Finishes, K_TruckPaint)});
F_BothSides(Value(), {MakeFn([=](const Value& Self_, Args A_) mutable -> Value {
Value v_Side = A_[0];
Set(v_A, K_Finish, Get(g_Finishes, K_CastSteel));
CallMethod(v_A, K_Box, {Value(0.0), Value(0.085), Mul(v_Side, Value(0.74)), Value(1.05), Value(0.11), Value(0.08), Value(0.012)});
{
Value t64_ = Iter(MakeArray({Neg(Value(0.38)), Value(0.38)}));
for (size_t t65_ = 0u; t65_ < Length(t64_); ++t65_) {
Value v_X = ElementAt(t64_, t65_);
CallMethod(v_A, K_Cylinder, {MakeArray({v_X, Value(0.12), Mul(v_Side, Value(0.74))}), MakeArray({v_X, Value(0.36), Mul(v_Side, Value(0.74))}), Value(0.024), Value(8.0)});
}
}
{
Value t66_ = Iter(Get(v_D, K_Axles));
for (size_t t67_ = 0u; t67_ < Length(t66_); ++t67_) {
Value v_X = ElementAt(t66_, t67_);
{
F_BearingCap(Value(), {v_A, v_X, Get(v_D, K_Radius), Mul(v_Side, Value(0.96)), v_Side, Value(0.09), Get(g_Finishes, K_DarkSteel)});
Set(v_A, K_Finish, Get(g_Finishes, K_Rubber));
CallMethod(v_A, K_Box, {v_X, Add(Get(v_D, K_Radius), Value(0.13)), Mul(v_Side, Value(0.95)), Value(0.2), Value(0.09), Value(0.12), Value(0.02)});
}
}
}
{
Value t68_ = Iter(MakeArray({Neg(Value(0.13)), Value(0.13)}));
for (size_t t69_ = 0u; t69_ < Length(t68_); ++t69_) {
Value v_X = ElementAt(t68_, t69_);
F_CoilNest(Value(), {v_A, v_X, Value(0.5), Mul(v_Side, Value(0.95)), Value(0.085), Value(0.17)});
}
}
return Value();
})});
F_TractionMotors(Value(), {v_A, v_D});
return Value();
})}})}, {K_SingleTruckTram, MakeObject({{K_Label, S_27}, {K_Axles, MakeArray({Neg(Value(1.15)), Value(1.15)})}, {K_Radius, Value(0.4)}, {K_WheelStyle, S_15}, {K_Discs, Value(false)}, {K_Construct, MakeFn([=](const Value& This, Args A_) mutable -> Value {
Value v_A = A_[0];
Value v_D = A_[1];
Set(v_A, K_Finish, Get(g_Finishes, K_CastSteel));
F_BothSides(Value(), {MakeFn([=](const Value& Self_, Args A_) mutable -> Value {
Value v_Side = A_[0];
Value v_Z = Mul(v_Side, Value(0.98));
F_Strap(Value(), {v_A, MakeArray({MakeArray({Neg(Value(2.15)), Value(0.62)}), MakeArray({Neg(Value(1.4)), Value(0.62)}), MakeArray({Value(1.4), Value(0.62)}), MakeArray({Value(2.15), Value(0.62)})}), Value(0.05), v_Z, Value(0.09)});
F_Strap(Value(), {v_A, MakeArray({MakeArray({Neg(Value(1.42)), Value(0.24)}), MakeArray({Neg(Value(0.9)), Value(0.23)}), MakeArray({Value(0.9), Value(0.23)}), MakeArray({Value(1.42), Value(0.24)})}), Value(0.035), v_Z, Value(0.08)});
F_Strap(Value(), {v_A, MakeArray({MakeArray({Neg(Value(0.92)), Value(0.25)}), MakeArray({Neg(Value(0.3)), Value(0.58)}), MakeArray({Value(0.3), Value(0.58)}), MakeArray({Value(0.92), Value(0.25)})}), Value(0.03), v_Z, Value(0.07)});
{
Value t70_ = Iter(Get(v_D, K_Axles));
for (size_t t71_ = 0u; t71_ < Length(t70_); ++t71_) {
Value v_X = ElementAt(t70_, t71_);
{
F_JournalBox(Value(), {v_A, v_X, Get(v_D, K_Radius), v_Z, v_Side});
Set(v_A, K_Finish, Get(g_Finishes, K_CastSteel));
{
Value t72_ = Iter(MakeArray({Neg(Value(0.2)), Value(0.2)}));
for (size_t t73_ = 0u; t73_ < Length(t72_); ++t73_) {
Value v_Lead = ElementAt(t72_, t73_);
CallMethod(v_A, K_Box, {Add(v_X, v_Lead), Value(0.42), v_Z, Value(0.055), Value(0.42), Value(0.1)});
}
}
F_CoilNest(Value(), {v_A, v_X, Value(0.57), v_Z, Value(0.06), Value(0.05)});
}
}
}
F_LeafSpring(Value(), {v_A, Neg(Value(1.75)), Value(0.82), v_Z, Value(0.8), Value(0.07), Value(6.0), Value(0.075)});
F_LeafSpring(Value(), {v_A, Value(1.75), Value(0.82), v_Z, Value(0.8), Value(0.07), Value(6.0), Value(0.075)});
{
Value t74_ = Iter(MakeArray({Neg(Value(0.45)), Value(0.45)}));
for (size_t t75_ = 0u; t75_ < Length(t74_); ++t75_) {
Value v_X = ElementAt(t74_, t75_);
F_CoilNest(Value(), {v_A, v_X, Value(0.65), v_Z, Value(0.07), Value(0.16)});
}
}
Set(v_A, K_Finish, Get(g_Finishes, K_CastSteel));
return Value();
})});
{
Value t76_ = Iter(MakeArray({Neg(Value(2.0)), Neg(Value(0.35)), Value(0.35), Value(2.0)}));
for (size_t t77_ = 0u; t77_ < Length(t76_); ++t77_) {
Value v_X = ElementAt(t76_, t77_);
CallMethod(v_A, K_Box, {v_X, Value(0.58), Value(0.0), Value(0.09), Value(0.09), Value(1.96)});
}
}
F_TractionMotors(Value(), {v_A, v_D});
F_BrakeBlocks(Value(), {v_A, v_D, Value(false)});
return Value();
})}})}});
g_SeedStream = MakeClass([=](const Value& This, Args A_) mutable -> Value {
Set(This, K_Cursor, Value());
Set(This, K_Origin, Value());
Value v_Seed = A_[0];
Set(This, K_Origin, UShr(v_Seed, Value(0.0)));
Set(P2{This, F_ScrambleSeed(Value(), {Add((UShr(v_Seed, Value(0.0))), Value(2654435769.0))})}, K_Cursor);
return Value();
}, {
{K_Branch, MakeFn([=](const Value& This, Args A_) mutable -> Value {
Value v_Label = A_[0];
return New(g__SeedStream, {F_ScrambleSeed(Value(), {BitXor(P2{Get(This, K_Origin), F_HashLabel(Value(), {v_Label})})})});
return Value();
})},
{K_Next, MakeFn([=](const Value& This, Args A_) mutable -> Value {
Set(This, K_Cursor, UShr(Add(Get(This, K_Cursor), Value(1831565813.0)), Value(0.0)));
Value v_T = Get(This, K_Cursor);
(v_T = Math_imul({BitXor(v_T, UShr(v_T, Value(15.0))), BitOr(v_T, Value(1.0))}));
(v_T = BitXor(P2{v_T, Add(P2{v_T, Math_imul({BitXor(v_T, UShr(v_T, Value(7.0))), BitOr(v_T, Value(61.0))})})}));
return Div((UShr((BitXor(v_T, UShr(v_T, Value(14.0)))), Value(0.0))), Value(4294967296.0));
return Value();
})},
{K_Range, MakeFn([=](const Value& This, Args A_) mutable -> Value {
Value v_Low = A_[0];
Value v_High = A_[1];
return Add(P2{v_Low, Mul(P2{(Sub(v_High, v_Low)), CallMethod(This, K_Next, Args())})});
return Value();
})},
{K_Integer, MakeFn([=](const Value& This, Args A_) mutable -> Value {
Value v_Low = A_[0];
Value v_High = A_[1];
return Add(P2{v_Low, Math_floor({Mul(P2{CallMethod(This, K_Next, Args()), (Add(Sub(v_High, v_Low), Value(1.0)))})})});
return Value();
})},
{K_Chance, MakeFn([=](const Value& This, Args A_) mutable -> Value {
Value v_Probability = A_[0];
return Value(Lt(P2{CallMethod(This, K_Next, Args()), v_Probability}));
return Value();
})},
{K_Choose, MakeFn([=](const Value& This, Args A_) mutable -> Value {
Value v_List = A_[0];
return GetIndex(P2{v_List, Math_min({Sub(Get(v_List, K_length), Value(1.0)), Math_floor({Mul(P2{CallMethod(This, K_Next, Args()), Get(v_List, K_length)})})})});
return Value();
})}});
g__SeedStream = g_SeedStream;
g_WagonColours = MakeArray({MakeArray({Value(0.42), Value(0.17), Value(0.11)}), MakeArray({Value(0.3), Value(0.14), Value(0.1)}), MakeArray({Value(0.16), Value(0.24), Value(0.36)}), MakeArray({Value(0.2), Value(0.32), Value(0.24)}), MakeArray({Value(0.52), Value(0.5), Value(0.46)}), MakeArray({Value(0.62), Value(0.42), Value(0.13)}), MakeArray({Value(0.24), Value(0.25), Value(0.27)}), MakeArray({Value(0.48), Value(0.1), Value(0.1)}), MakeArray({Value(0.12), Value(0.33), Value(0.42)}), MakeArray({Value(0.68), Value(0.66), Value(0.6)})});
g_ContainerColours = MakeArray({MakeArray({Value(0.62), Value(0.12), Value(0.1)}), MakeArray({Value(0.1), Value(0.25), Value(0.48)}), MakeArray({Value(0.8), Value(0.42), Value(0.08)}), MakeArray({Value(0.13), Value(0.4), Value(0.3)}), MakeArray({Value(0.72), Value(0.72), Value(0.7)}), MakeArray({Value(0.35), Value(0.36), Value(0.38)}), MakeArray({Value(0.45), Value(0.2), Value(0.36)}), MakeArray({Value(0.16), Value(0.45), Value(0.55)}), MakeArray({Value(0.76), Value(0.62), Value(0.14)})});
g_Coat = MakeFn([=](const Value& Self_, Args A_) mutable -> Value {
Value v_C = A_[0];
Value v_Roughness = A_[1];
if (IsUndef(v_Roughness)) v_Roughness = Value(0.55);
return (MakeObject({{K_Colour, v_C}, {K_Roughness, v_Roughness}, {K_Metalness, Value(0.0)}}));
return Value();
});
g_Wagons = MakeObject({{K_Boxcar, MakeFn([=](const Value& This, Args A_) mutable -> Value {
Value v_D = A_[0];
Value v_S = A_[1];
Value v_L = CallMethod(v_S, K_Range, {Value(12.4), Value(16.2)});
Value v_Roof = CallMethod(v_S, K_Range, {Value(4.1), Value(4.5)});
Value v_Ribbed = CallMethod(v_S, K_Chance, {Value(0.6)});
Value v_DoorWidth = CallMethod(v_S, K_Range, {Value(2.2), Value(3.1)});
Value v_Paint = Call(g_Coat, Value(), {CallMethod(v_S, K_Choose, {g_WagonColours})});
Value v_Hull = MakeObject({{K_CentreX, Value(0.0)}, {K_Length, Sub(v_L, Value(0.16))}, {K_Section, MakeObject({{K_Category, S_44}, {K_Width, Value(2.86)}, {K_FloorY, Value(1.1)}, {K_RoofY, v_Roof}, {K_SillInset, Value(0.0)}, {K_SillRadius, Value(0.03)}, {K_CantInset, Value(0.0)}, {K_CantrailY, Sub(v_Roof, Value(0.34))}, {K_RoofExponent, CallMethod(v_S, K_Range, {Value(1.5), Value(2.4)})}})}, {K_Front, MakeObject({{K_Style, S_59}, {K_Reach, Value(0.08)}})}, {K_Rear, MakeObject({{K_Style, S_59}, {K_Reach, Value(0.08)}})}, {K_Apertures, MakeArray(Args())}, {K_Reliefs, (Truthy(v_Ribbed) ? Value(MakeArray({MakeObject({{K_Direction, S_72}, {K_From, Add(Div(Neg(v_L), Value(2.0)), Value(0.4))}, {K_To, Sub(Div(Neg(v_DoorWidth), Value(2.0)), Value(0.4))}, {K_FloorY, Value(1.35)}, {K_RoofY, Sub(v_Roof, Value(0.4))}, {K_Pitch, Value(0.44)}, {K_Depth, Value(0.042)}}), MakeObject({{K_Direction, S_72}, {K_From, Add(Div(v_DoorWidth, Value(2.0)), Value(0.4))}, {K_To, Sub(Div(v_L, Value(2.0)), Value(0.4))}, {K_FloorY, Value(1.35)}, {K_RoofY, Sub(v_Roof, Value(0.4))}, {K_Pitch, Value(0.44)}, {K_Depth, Value(0.042)}})})) : Value(MakeArray(Args())))}, {K_SkinFinish, v_Paint}, {K_LinerFinish, Get(g_Finishes, K_InteriorTimber)}, {K_Thickness, Value(0.08)}, {K_RibPitch, Value(0.66)}, {K_GlassLoss, Value(0.0)}});
return F_WagonShell(Value(), {S_73, v_L, Value(1.43), Value(1.1), v_Roof, MakeArray({v_Hull}), v_D, MakeArray({MakeObject({{K_Category, S_70}, {K_X, Mul(Neg(v_L), Value(0.31))}, {K_Y, Sub(v_Roof, Value(1.15))}, {K_Height, Value(0.3)}, {K_Side, Value(0.0)}}), MakeObject({{K_Category, S_67}, {K_X, Mul(Neg(v_L), Value(0.31))}, {K_Y, Sub(v_Roof, Value(1.6))}, {K_Height, Value(0.2)}, {K_Side, Value(0.0)}}), MakeObject({{K_Category, S_74}, {K_X, Mul(v_L, Value(0.32))}, {K_Y, Sub(v_Roof, Value(1.4))}, {K_Height, Value(0.85)}, {K_Side, Value(0.0)}}), MakeObject({{K_Category, S_71}, {K_X, Mul(v_L, Value(0.32))}, {K_Y, Value(1.5)}, {K_Height, Value(0.07)}, {K_Side, Value(0.0)}})}), MakeFn([=](const Value& Self_, Args A_) mutable -> Value {
Value v_A = A_[0];
F_CentreSill(Value(), {v_A, v_L, Value(1.1)});
Value v_DoorHigh = Sub(v_Roof, Value(0.42));
{
Value t265_ = Iter(MakeArray({Neg(Value(1.0)), Value(1.0)}));
for (size_t t266_ = 0u; t266_ < Length(t265_); ++t266_) {
Value v_Side = ElementAt(t265_, t266_);
{
Set(v_A, K_Finish, v_Paint);
Value v_Z = Mul(v_Side, Value(1.475));
CallMethod(v_A, K_Box, {Value(0.05), Div((Add(Value(1.24), v_DoorHigh)), Value(2.0)), v_Z, v_DoorWidth, Sub(v_DoorHigh, Value(1.24)), Value(0.045), Value(0.012)});
{
Value v_K = Value(0.0);
for (; Lt(v_K, Value(5.0)); PostAdd(v_K, 1.0)) {
CallMethod(v_A, K_Box, {Value(0.05), Add(Value(1.45), Div(Mul(v_K, (Sub(v_DoorHigh, Value(1.62)))), Value(4.0))), Add(v_Z, Mul(v_Side, Value(0.028))), Sub(v_DoorWidth, Value(0.12)), Value(0.085), Value(0.035), Value(0.012)});
}
}
{
Value t267_ = Iter(MakeArray({Neg(Value(0.5)), Value(0.5)}));
for (size_t t268_ = 0u; t268_ < Length(t267_); ++t268_) {
Value v_E = ElementAt(t267_, t268_);
CallMethod(v_A, K_Box, {Add(Value(0.05), Mul(v_E, (Sub(v_DoorWidth, Value(0.08))))), Div((Add(Value(1.24), v_DoorHigh)), Value(2.0)), Add(v_Z, Mul(v_Side, Value(0.026))), Value(0.07), Sub(v_DoorHigh, Value(1.24)), Value(0.03), Value(0.01)});
}
}
Set(v_A, K_Finish, Get(g_Finishes, K_DarkSteel));
{
Value t269_ = Iter(MakeArray({Value(1.2), Add(v_DoorHigh, Value(0.04))}));
for (size_t t270_ = 0u; t270_ < Length(t269_); ++t270_) {
Value v_Y = ElementAt(t269_, t270_);
CallMethod(v_A, K_Box, {Mul(v_DoorWidth, Value(0.3)), v_Y, Mul(v_Side, Value(1.49)), Mul(v_DoorWidth, Value(2.0)), Value(0.06), Value(0.07), Value(0.01)});
}
}
CallMethod(v_A, K_Cylinder, {MakeArray({Mul(Neg(v_DoorWidth), Value(0.36)), Value(1.35), Add(v_Z, Mul(v_Side, Value(0.07)))}), MakeArray({Mul(Neg(v_DoorWidth), Value(0.36)), Sub(v_DoorHigh, Value(0.1)), Add(v_Z, Mul(v_Side, Value(0.07)))}), Value(0.019), Value(9.0)});
CallMethod(v_A, K_Box, {Mul(Neg(v_DoorWidth), Value(0.36)), Value(2.1), Add(v_Z, Mul(v_Side, Value(0.08))), Value(0.32), Value(0.05), Value(0.03)});
F_Ladder(Value(), {v_A, Sub(Div(v_L, Value(2.0)), Value(0.38)), Value(1.0), (Truthy(Get(v_D, K_Modern)) ? Value(Value(2.5)) : Value(Sub(v_Roof, Value(0.2)))), Mul(v_Side, Value(1.44)), v_Side});
F_Ladder(Value(), {v_A, Add(Div(Neg(v_L), Value(2.0)), Value(0.38)), Value(1.0), Value(2.5), Mul(v_Side, Value(1.44)), v_Side});
if (!Truthy(v_Ribbed)) {
{
Set(v_A, K_Finish, v_Paint);
{
Value v_X = Add(Div(v_DoorWidth, Value(2.0)), Value(0.5));
for (; Lt(v_X, Sub(Div(v_L, Value(2.0)), Value(0.3))); (v_X = Add(P2{v_X, Value(0.95)}))) {
{
Value t271_ = Iter(MakeArray({Neg(Value(1.0)), Value(1.0)}));
for (size_t t272_ = 0u; t272_ < Length(t271_); ++t272_) {
Value v_E = ElementAt(t271_, t272_);
{
CallMethod(v_A, K_Box, {Mul(v_E, v_X), Div((Sub(Add(Value(1.2), v_Roof), Value(0.4))), Value(2.0)), Mul(v_Side, Value(1.445)), Value(0.09), Sub(v_Roof, Value(1.6)), Value(0.05), Value(0.012)});
F_RivetRow(Value(), {v_A, MakeArray({Add(Mul(v_E, v_X), Value(0.07)), Value(1.3), Mul(v_Side, Value(1.431))}), MakeArray({Add(Mul(v_E, v_X), Value(0.07)), Sub(v_Roof, Value(0.5)), Mul(v_Side, Value(1.431))}), Value(0.13), MakeArray({Value(0.0), Value(0.0), v_Side})});
}
}
}
}
}
}
}
}
}
}
Set(v_A, K_Finish, Get(g_Finishes, K_Galvanised));
{
Value v_X = Add(Div(Neg(v_L), Value(2.0)), Value(0.9));
for (; Lt(v_X, Sub(Div(v_L, Value(2.0)), Value(0.4))); (v_X = Add(P2{v_X, Value(0.98)}))) {
CallMethod(v_A, K_Within, {F_PlaceAt(Value(), {v_X, Value(0.0), Value(0.0)}), MakeFn([=](const Value& Self_, Args A_) mutable -> Value {
return CallMethod(v_A, K_Box, {Value(0.0), Add(v_Roof, Value(0.006)), Value(0.0), Value(0.06), Value(0.03), Value(1.5), Value(0.008)});
return Value();
})});
}
}
if (!Truthy(Get(v_D, K_Modern))) {
{
Set(v_A, K_Finish, Get(g_Finishes, K_Timber));
{
Value t273_ = Iter(MakeArray({Neg(Value(0.16)), Value(0.0), Value(0.16)}));
for (size_t t274_ = 0u; t274_ < Length(t273_); ++t274_) {
Value v_Z = ElementAt(t273_, t274_);
CallMethod(v_A, K_Box, {Value(0.0), Add(v_Roof, Value(0.12)), v_Z, Sub(v_L, Value(0.3)), Value(0.03), Value(0.14), Value(0.005)});
}
}
{
Value v_X = Add(Div(Neg(v_L), Value(2.0)), Value(0.6));
for (; Lt(v_X, Div(v_L, Value(2.0))); (v_X = Add(P2{v_X, Value(1.2)}))) {
CallMethod(v_A, K_Box, {v_X, Add(v_Roof, Value(0.07)), Value(0.0), Value(0.05), Value(0.08), Value(0.5)});
}
}
}
}
Set(v_A, K_Finish, v_Paint);
{
Value t275_ = Iter(MakeArray({Neg(Value(1.0)), Value(1.0)}));
for (size_t t276_ = 0u; t276_ < Length(t275_); ++t276_) {
Value v_E = ElementAt(t275_, t276_);
{
Value v_K = Value(0.0);
for (; Lt(v_K, Value(6.0)); PostAdd(v_K, 1.0)) {
CallMethod(v_A, K_Box, {Mul(v_E, (Add(Div(v_L, Value(2.0)), Value(0.012)))), Add(Value(1.5), Div(Mul(v_K, (Sub(v_Roof, Value(2.1)))), Value(5.0))), Value(0.0), Value(0.05), Value(0.13), Value(2.5), Value(0.022)});
}
}
}
}
F_HandBrake(Value(), {v_A, Div(v_L, Value(2.0)), Sub(v_Roof, Value(0.75)), Value(0.75), Value(1.0)});
return Value();
})});
return Value();
})}, {K_TankCar, MakeFn([=](const Value& This, Args A_) mutable -> Value {
Value v_D = A_[0];
Value v_S = A_[1];
Value v_L = CallMethod(v_S, K_Range, {Value(12.8), Value(17.2)});
Value v_R = CallMethod(v_S, K_Range, {Value(1.2), Value(1.43)});
Value v_Y0 = Value(1.18);
Value v_Paint = Call(g_Coat, Value(), {CallMethod(v_S, K_Choose, {MakeArray({MakeArray({Value(0.09), Value(0.09), Value(0.1)}), MakeArray({Value(0.82), Value(0.82), Value(0.8)}), MakeArray({Value(0.5), Value(0.5), Value(0.52)}), MakeArray({Value(0.62), Value(0.3), Value(0.1)}), MakeArray({Value(0.14), Value(0.3), Value(0.42)}), MakeArray({Value(0.7), Value(0.64), Value(0.45)})})}), Value(0.36)});
Value v_Hull = MakeObject({{K_CentreX, Value(0.0)}, {K_Length, Sub(v_L, Value(2.4))}, {K_Section, MakeObject({{K_Category, S_58}, {K_Width, Mul(v_R, Value(2.0))}, {K_FloorY, v_Y0}, {K_RoofY, Add(v_Y0, Mul(v_R, Value(2.0)))}, {K_SillInset, Value(0.0)}, {K_SillRadius, Value(0.0)}, {K_CantInset, Value(0.0)}, {K_CantrailY, Add(v_Y0, v_R)}, {K_RoofExponent, Value(2.0)}})}, {K_Front, MakeObject({{K_Style, S_75}, {K_Reach, Value(0.62)}})}, {K_Rear, MakeObject({{K_Style, S_75}, {K_Reach, Value(0.62)}})}, {K_Apertures, MakeArray(Args())}, {K_Reliefs, MakeArray(Args())}, {K_SkinFinish, v_Paint}, {K_LinerFinish, Get(g_Finishes, K_CastSteel)}, {K_Thickness, Value(0.016)}, {K_RibPitch, Value(0.0)}, {K_GlassLoss, Value(0.0)}});
Value v_Band = (Truthy(CallMethod(v_S, K_Chance, {Value(0.5)})) ? Value(Call(g_Coat, Value(), {CallMethod(v_S, K_Choose, {g_ContainerColours})})) : Value(Null()));
return F_WagonShell(Value(), {S_76, v_L, v_R, v_Y0, Add(v_Y0, Mul(v_R, Value(2.0))), MakeArray({v_Hull}), v_D, MakeArray({MakeObject({{K_Category, S_70}, {K_X, Mul(Neg(v_L), Value(0.2))}, {K_Y, Add(v_Y0, Mul(v_R, Value(1.25)))}, {K_Height, Value(0.34)}, {K_Side, Value(0.0)}}), MakeObject({{K_Category, S_67}, {K_X, Mul(Neg(v_L), Value(0.2))}, {K_Y, Add(v_Y0, Mul(v_R, Value(0.88)))}, {K_Height, Value(0.2)}, {K_Side, Value(0.0)}}), MakeObject({{K_Category, S_71}, {K_X, Mul(v_L, Value(0.24))}, {K_Y, Add(v_Y0, Mul(v_R, Value(0.8)))}, {K_Height, Value(0.07)}, {K_Side, Value(0.0)}})}), MakeFn([=](const Value& Self_, Args A_) mutable -> Value {
Value v_A = A_[0];
F_CentreSill(Value(), {v_A, v_L, Value(1.14)});
Value v_Top = Add(v_Y0, Mul(v_R, Value(2.0)));
Set(v_A, K_Finish, Get(g_Finishes, K_CastSteel));
{
Value t277_ = Iter(MakeArray({Neg(Value(1.0)), Value(1.0)}));
for (size_t t278_ = 0u; t278_ < Length(t277_); ++t278_) {
Value v_E = ElementAt(t277_, t278_);
{
Value v_X = Mul(v_E, (Sub(Div(v_L, Value(2.0)), Value(2.1))));
CallMethod(v_A, K_Within, {F_PlaceAt(Value(), {v_X, Value(0.0), Value(0.0), Div(Value(3.141592653589793), Value(2.0))}), MakeFn([=](const Value& Self_, Args A_) mutable -> Value {
return CallMethod(v_A, K_Prism, {F_FilletOutline(Value(), {MakeArray({MakeArray({Neg(Value(1.15)), Value(1.08), Value(0.03)}), MakeArray({Value(1.15), Value(1.08), Value(0.03)}), MakeArray({Value(1.15), Value(1.5), Value(0.05)}), MakeArray({Value(0.7), Value(1.32), Value(0.3)}), MakeArray({Neg(Value(0.7)), Value(1.32), Value(0.3)}), MakeArray({Neg(Value(1.15)), Value(1.5), Value(0.05)})}), Value(6.0)}), MakeArray(Args()), Neg(Value(0.16)), Value(0.16), Value(0.014)});
return Value();
})});
CallMethod(v_A, K_Lathe, {MakeArray({MakeArray({Add(v_R, Value(0.004)), Neg(Value(0.06))}), MakeArray({Add(v_R, Value(0.016)), Neg(Value(0.055))}), MakeArray({Add(v_R, Value(0.016)), Value(0.055)}), MakeArray({Add(v_R, Value(0.004)), Value(0.06)})}), Value(60.0), S_9, v_X, Add(v_Y0, v_R), Value(0.0)});
}
}
}
if (Truthy(v_Band)) {
{
Set(v_A, K_Finish, v_Band);
CallMethod(v_A, K_Lathe, {MakeArray({MakeArray({Add(v_R, Value(0.003)), Neg(Value(0.5))}), MakeArray({Add(v_R, Value(0.006)), Neg(Value(0.49))}), MakeArray({Add(v_R, Value(0.006)), Value(0.49)}), MakeArray({Add(v_R, Value(0.003)), Value(0.5)})}), Value(64.0), S_9, Value(0.0), Add(v_Y0, v_R), Value(0.0)});
}
}
Set(v_A, K_Finish, v_Paint);
{
Value v_X = Add(Div(Neg(v_L), Value(2.0)), Value(2.6));
for (; Lt(v_X, Sub(Div(v_L, Value(2.0)), Value(2.0))); (v_X = Add(P2{v_X, Value(2.05)}))) {
CallMethod(v_A, K_Lathe, {MakeArray({MakeArray({v_R, Neg(Value(0.018))}), MakeArray({Add(v_R, Value(0.007)), Value(0.0)}), MakeArray({v_R, Value(0.018)})}), Value(56.0), S_9, v_X, Add(v_Y0, v_R), Value(0.0)});
}
}
CallMethod(v_A, K_Lathe, {MakeArray({MakeArray({Value(0.46), Neg(Value(0.12))}), MakeArray({Value(0.46), Value(0.28)}), MakeArray({Value(0.52), Value(0.29)}), MakeArray({Value(0.52), Value(0.34)}), MakeArray({Value(0.3), Value(0.38)}), MakeArray({Value(0.0), Value(0.4)})}), Value(36.0), S_10, Value(0.0), v_Top, Value(0.0)});
Set(v_A, K_Finish, Get(g_Finishes, K_Galvanised));
{
Value v_K = Value(0.0);
for (; Lt(v_K, Value(12.0)); PostAdd(v_K, 1.0)) {
CallMethod(v_A, K_Dome, {Mul(P2{Math_cos({Mul(v_K, Value(0.5236))}), Value(0.47)}), Add(v_Top, Value(0.34)), Mul(P2{Math_sin({Mul(v_K, Value(0.5236))}), Value(0.47)}), Value(0.022), Value(0.03), Value(0.0), Value(1.0), Value(0.0), Value(6.0), Value(2.0)});
}
}
CallMethod(v_A, K_Lathe, {MakeArray({MakeArray({Value(0.05), Value(0.0)}), MakeArray({Value(0.05), Value(0.22)}), MakeArray({Value(0.09), Value(0.24)}), MakeArray({Value(0.09), Value(0.3)}), MakeArray({Value(0.0), Value(0.31)})}), Value(14.0), S_10, Value(0.85), Sub(v_Top, Value(0.03)), Value(0.1)});
{
Value t279_ = Iter(MakeArray({Neg(Value(0.62)), Value(0.62)}));
for (size_t t280_ = 0u; t280_ < Length(t279_); ++t280_) {
Value v_Z = ElementAt(t279_, t280_);
{
Set(v_A, K_Finish, Get(g_Finishes, K_Galvanised));
CallMethod(v_A, K_Box, {Value(0.0), Sub(v_Top, Value(0.12)), v_Z, Value(3.0), Value(0.025), Value(0.42), Value(0.004)});
{
Value v_K = Value(0.0);
for (; Lt(v_K, Value(12.0)); PostAdd(v_K, 1.0)) {
CallMethod(v_A, K_Box, {Add(Neg(Value(1.4)), Mul(v_K, Value(0.254))), Sub(v_Top, Value(0.1)), v_Z, Value(0.012), Value(0.012), Value(0.4), Value(0.0)});
}
}
F_Handrail(Value(), {v_A, MakeArray({MakeArray({Neg(Value(1.45)), Sub(v_Top, Value(0.12)), Add(P2{v_Z, Mul(P2{Math_sign({v_Z}), Value(0.2)})})}), MakeArray({Neg(Value(1.45)), Add(v_Top, Value(0.62)), Add(P2{v_Z, Mul(P2{Math_sign({v_Z}), Value(0.2)})})}), MakeArray({Value(1.45), Add(v_Top, Value(0.62)), Add(P2{v_Z, Mul(P2{Math_sign({v_Z}), Value(0.2)})})}), MakeArray({Value(1.45), Sub(v_Top, Value(0.12)), Add(P2{v_Z, Mul(P2{Math_sign({v_Z}), Value(0.2)})})})}), Value(0.017), Get(g_Finishes, K_SafetyYellow)});
Set(v_A, K_Finish, Get(g_Finishes, K_DarkSteel));
CallMethod(v_A, K_Cylinder, {MakeArray({Value(0.3), Value(1.12), Mul(P2{Math_sign({v_Z}), (Add(v_R, Value(0.1)))})}), MakeArray({Value(0.3), Add(v_Y0, v_R), Mul(P2{Math_sign({v_Z}), (Add(v_R, Value(0.11)))})}), Value(0.018), Value(8.0)});
F_Ladder(Value(), {v_A, Value(0.52), Value(1.05), Sub(v_Top, Value(0.32)), Mul(P2{Math_sign({v_Z}), (Add(v_R, Value(0.02)))}), Math_sign({v_Z})});
F_Handrail(Value(), {v_A, MakeArray({MakeArray({Add(Div(Neg(v_L), Value(2.0)), Value(0.5)), Value(1.5), Mul(P2{Math_sign({v_Z}), (Add(v_R, Value(0.06)))})}), MakeArray({Sub(Div(v_L, Value(2.0)), Value(0.5)), Value(1.5), Mul(P2{Math_sign({v_Z}), (Add(v_R, Value(0.06)))})})}), Value(0.016), Get(g_Finishes, K_DarkSteel)});
}
}
}
F_HandBrake(Value(), {v_A, Sub(Div(v_L, Value(2.0)), Value(0.2)), Value(1.9), Value(0.5), Value(1.0)});
Set(v_A, K_Finish, Get(g_Finishes, K_CastSteel));
CallMethod(v_A, K_Cylinder, {MakeArray({Value(0.0), Add(v_Y0, Value(0.02)), Value(0.0)}), MakeArray({Value(0.0), Value(0.55), Value(0.0)}), Value(0.09), Value(16.0)});
CallMethod(v_A, K_Lathe, {MakeArray({MakeArray({Value(0.13), Neg(Value(0.05))}), MakeArray({Value(0.14), Value(0.0)}), MakeArray({Value(0.13), Value(0.05)})}), Value(18.0), S_10, Value(0.0), Value(0.6), Value(0.0)});
return Value();
})});
return Value();
})}, {K_OpenHopper, MakeFn([=](const Value& This, Args A_) mutable -> Value {
Value v_D = A_[0];
Value v_S = A_[1];
Value v_L = CallMethod(v_S, K_Range, {Value(12.2), Value(15.8)});
Value v_Roof = CallMethod(v_S, K_Range, {Value(3.1), Value(3.7)});
Value v_Paint = Call(g_Coat, Value(), {CallMethod(v_S, K_Choose, {g_WagonColours}), Value(0.7)});
Value v_Load = CallMethod(v_S, K_Choose, {MakeArray({Get(g_Finishes, K_Coal), MakeObject({{K_Colour, MakeArray({Value(0.45), Value(0.38), Value(0.3)})}, {K_Roughness, Value(0.95)}, {K_Metalness, Value(0.0)}}), MakeObject({{K_Colour, MakeArray({Value(0.55), Value(0.53), Value(0.5)})}, {K_Roughness, Value(0.95)}, {K_Metalness, Value(0.0)}})})});
Value v_Hull = MakeObject({{K_CentreX, Value(0.0)}, {K_Length, Sub(v_L, Value(0.2))}, {K_Section, MakeObject({{K_Category, S_44}, {K_Width, Value(2.92)}, {K_FloorY, Value(1.55)}, {K_RoofY, v_Roof}, {K_SillInset, Value(0.02)}, {K_SillRadius, Value(0.05)}, {K_CantInset, Value(0.0)}, {K_CantrailY, Sub(v_Roof, Value(0.05))}, {K_RoofExponent, Value(18.0)}})}, {K_Front, MakeObject({{K_Style, S_59}, {K_Reach, Value(0.1)}})}, {K_Rear, MakeObject({{K_Style, S_59}, {K_Reach, Value(0.1)}})}, {K_Apertures, MakeArray({MakeObject({{K_Plane, S_68}, {K_Pane, S_40}, {K_U, Value(0.0)}, {K_V, Value(0.0)}, {K_HalfU, Sub(Div(v_L, Value(2.0)), Value(0.2))}, {K_HalfV, Value(1.33)}, {K_Radius, Value(0.06)}, {K_Depth, Value(0.02)}, {K_Trim, MakeObject({{K_Reach, Value(0.07)}, {K_Height, Value(0.05)}, {K_Finish, v_Paint}})}})})}, {K_Reliefs, MakeArray(Args())}, {K_SkinFinish, v_Paint}, {K_LinerFinish, Get(g_Finishes, K_RibSteel)}, {K_Thickness, Value(0.05)}, {K_RibPitch, Value(0.9)}, {K_GlassLoss, Value(0.0)}});
return F_WagonShell(Value(), {S_77, v_L, Value(1.46), Value(1.1), v_Roof, MakeArray({v_Hull}), v_D, MakeArray({MakeObject({{K_Category, S_70}, {K_X, Mul(Neg(v_L), Value(0.12))}, {K_Y, Sub(v_Roof, Value(0.42))}, {K_Height, Value(0.3)}, {K_Side, Value(0.0)}}), MakeObject({{K_Category, S_67}, {K_X, Mul(v_L, Value(0.3))}, {K_Y, Sub(v_Roof, Value(0.42))}, {K_Height, Value(0.22)}, {K_Side, Value(0.0)}})}), MakeFn([=](const Value& Self_, Args A_) mutable -> Value {
Value v_A = A_[0];
F_CentreSill(Value(), {v_A, v_L, Value(1.2)});
F_Heap(Value(), {v_A, Add(Div(Neg(v_L), Value(2.0)), Value(0.26)), Sub(Div(v_L, Value(2.0)), Value(0.26)), Value(1.38), Sub(v_Roof, Value(0.38)), CallMethod(v_S, K_Range, {Value(0.35), Value(0.7)}), v_Load, Value(0.11), CallMethod(v_S, K_Integer, {Value(0.0), Value(999.0)})});
Set(v_A, K_Finish, v_Paint);
{
Value t281_ = Iter(MakeArray({Neg(Value(1.0)), Value(1.0)}));
for (size_t t282_ = 0u; t282_ < Length(t281_); ++t282_) {
Value v_Side = ElementAt(t281_, t282_);
{
{
Value v_X = Add(Div(Neg(v_L), Value(2.0)), Value(0.45));
for (; Lt(v_X, Sub(Div(v_L, Value(2.0)), Value(0.2))); (v_X = Add(P2{v_X, Value(0.92)}))) {
{
CallMethod(v_A, K_Box, {v_X, Div((Add(Value(1.62), v_Roof)), Value(2.0)), Mul(v_Side, Value(1.5)), Value(0.11), Sub(v_Roof, Value(1.66)), Value(0.085), Value(0.02)});
F_RivetRow(Value(), {v_A, MakeArray({Add(v_X, Value(0.09)), Value(1.7), Mul(v_Side, Value(1.461))}), MakeArray({Add(v_X, Value(0.09)), Sub(v_Roof, Value(0.12)), Mul(v_Side, Value(1.461))}), Value(0.14), MakeArray({Value(0.0), Value(0.0), v_Side})});
}
}
}
CallMethod(v_A, K_Box, {Value(0.0), Value(1.52), Mul(v_Side, Value(1.44)), Sub(v_L, Value(0.3)), Value(0.16), Value(0.1), Value(0.015)});
F_Ladder(Value(), {v_A, Sub(Div(v_L, Value(2.0)), Value(0.3)), Value(1.0), Sub(v_Roof, Value(0.1)), Mul(v_Side, Value(1.5)), v_Side});
Set(v_A, K_Finish, v_Paint);
}
}
}
Value v_Bays = Value(3.0);
Value v_Clear = Sub(P2{Sub(P2{Div(v_L, Value(2.0)), Math_min({Value(2.3), Mul(v_L, Value(0.19))})}), Value(1.15)});
{
Value v_K = Value(0.0);
for (; Lt(v_K, v_Bays); PostAdd(v_K, 1.0)) {
{
Value v_X = Add(Neg(v_Clear), Div(Mul(Mul(v_Clear, Value(2.0)), (Add(v_K, Value(0.5)))), v_Bays));
Value v_W = Div(Div(Mul(v_Clear, Value(2.0)), v_Bays), Value(2.0));
CallMethod(v_A, K_Prism, {F_FilletOutline(Value(), {MakeArray({MakeArray({Add(Sub(v_X, v_W), Value(0.06)), Value(1.55), Value(0.02)}), MakeArray({Sub(Add(v_X, v_W), Value(0.06)), Value(1.55), Value(0.02)}), MakeArray({Add(v_X, Value(0.22)), Value(0.55), Value(0.03)}), MakeArray({Sub(v_X, Value(0.22)), Value(0.55), Value(0.03)})}), Value(3.0)}), MakeArray(Args()), Neg(Value(1.05)), Value(1.05), Value(0.015)});
Set(v_A, K_Finish, Get(g_Finishes, K_DarkSteel));
CallMethod(v_A, K_Box, {v_X, Value(0.53), Value(0.0), Value(0.5), Value(0.06), Value(2.2), Value(0.012)});
CallMethod(v_A, K_Cylinder, {MakeArray({v_X, Value(0.5), Neg(Value(1.18))}), MakeArray({v_X, Value(0.5), Value(1.18)}), Value(0.034), Value(10.0)});
Set(v_A, K_Finish, v_Paint);
}
}
}
{
Value t283_ = Iter(MakeArray({Neg(Value(1.0)), Value(1.0)}));
for (size_t t284_ = 0u; t284_ < Length(t283_); ++t284_) {
Value v_E = ElementAt(t283_, t284_);
CallMethod(v_A, K_Prism, {MakeArray({MakeArray({Mul(v_E, (Sub(Div(v_L, Value(2.0)), Value(0.12)))), Value(1.6)}), MakeArray({Mul(v_E, (Sub(Div(v_L, Value(2.0)), Value(1.7)))), Value(1.24)}), MakeArray({Mul(v_E, (Sub(Div(v_L, Value(2.0)), Value(1.7)))), Value(1.18)}), MakeArray({Mul(v_E, (Sub(Div(v_L, Value(2.0)), Value(0.12)))), Value(1.54)})}), MakeArray(Args()), Neg(Value(1.35)), Value(1.35), Value(0.01)});
}
}
F_HandBrake(Value(), {v_A, Div(v_L, Value(2.0)), Value(2.4), Value(0.7), Value(1.0)});
return Value();
})});
return Value();
})}, {K_ContainerFlat, MakeFn([=](const Value& This, Args A_) mutable -> Value {
Value v_D = A_[0];
Value v_S = A_[1];
Value v_Twin = CallMethod(v_S, K_Chance, {Value(0.4)});
Value v_L = (Truthy(v_Twin) ? Value(Value(13.6)) : Value(Value(14.4)));
Value v_Boxes = (Truthy(v_Twin) ? Value(MakeArray({MakeObject({{K_X, Value(3.15)}, {K_L, Value(6.06)}}), MakeObject({{K_X, Neg(Value(3.15))}, {K_L, Value(6.06)}})})) : Value(MakeArray({MakeObject({{K_X, Value(0.0)}, {K_L, Value(12.19)}})})));
Value v_Y0 = Value(1.17);
Value v_Tall = (Truthy(CallMethod(v_S, K_Chance, {Value(0.5)})) ? Value(Value(2.9)) : Value(Value(2.6)));
Value v_Paints = CallMethod(v_Boxes, K_map, {MakeFn([=](const Value& Self_, Args A_) mutable -> Value {
return Call(g_Coat, Value(), {CallMethod(v_S, K_Choose, {g_ContainerColours}), Value(0.5)});
return Value();
})});
Value v_Hulls = CallMethod(v_Boxes, K_map, {MakeFn([=](const Value& Self_, Args A_) mutable -> Value {
Value v_B = A_[0];
Value v_I = A_[1];
return (MakeObject({{K_CentreX, Get(v_B, K_X)}, {K_Length, Sub(Get(v_B, K_L), Value(0.06))}, {K_Section, MakeObject({{K_Category, S_44}, {K_Width, Value(2.44)}, {K_FloorY, v_Y0}, {K_RoofY, Add(v_Y0, v_Tall)}, {K_SillInset, Value(0.0)}, {K_SillRadius, Value(0.02)}, {K_CantInset, Value(0.0)}, {K_CantrailY, Sub(Add(v_Y0, v_Tall), Value(0.03))}, {K_RoofExponent, Value(22.0)}})}, {K_Front, MakeObject({{K_Style, S_59}, {K_Reach, Value(0.03)}})}, {K_Rear, MakeObject({{K_Style, S_59}, {K_Reach, Value(0.03)}})}, {K_Apertures, MakeArray(Args())}, {K_Reliefs, MakeArray({MakeObject({{K_Direction, S_72}, {K_From, Add(Sub(Get(v_B, K_X), Div(Get(v_B, K_L), Value(2.0))), Value(0.22))}, {K_To, Sub(Add(Get(v_B, K_X), Div(Get(v_B, K_L), Value(2.0))), Value(0.22))}, {K_FloorY, Add(v_Y0, Value(0.17))}, {K_RoofY, Sub(Add(v_Y0, v_Tall), Value(0.09))}, {K_Pitch, Value(0.278)}, {K_Depth, Neg(Value(0.036))}})})}, {K_SkinFinish, GetIndex(v_Paints, v_I)}, {K_LinerFinish, Get(g_Finishes, K_CastSteel)}, {K_Thickness, Value(0.02)}, {K_RibPitch, Value(0.0)}, {K_GlassLoss, Value(0.0)}}));
return Value();
})});
return F_WagonShell(Value(), {S_78, v_L, Value(1.3), Value(1.0), Add(v_Y0, v_Tall), v_Hulls, v_D, MakeArray({MakeObject({{K_Category, S_70}, {K_X, Get(GetIndex(v_Boxes, Value(0.0)), K_X)}, {K_Y, Add(v_Y0, Mul(v_Tall, Value(0.62)))}, {K_Height, Value(0.52)}, {K_Side, Value(0.0)}}), MakeObject({{K_Category, S_71}, {K_X, Mul(Neg(v_L), Value(0.32))}, {K_Y, Value(1.02)}, {K_Height, Value(0.06)}, {K_Side, Value(0.0)}})}), MakeFn([=](const Value& Self_, Args A_) mutable -> Value {
Value v_A = A_[0];
F_CentreSill(Value(), {v_A, v_L, Value(1.1)});
Set(v_A, K_Finish, Get(g_Finishes, K_TruckPaint));
{
Value t285_ = Iter(MakeArray({Neg(Value(1.0)), Value(1.0)}));
for (size_t t286_ = 0u; t286_ < Length(t285_); ++t286_) {
Value v_Side = ElementAt(t285_, t286_);
CallMethod(v_A, K_Prism, {F_FilletOutline(Value(), {MakeArray({MakeArray({Div(Neg(v_L), Value(2.0)), Value(1.12), Value(0.02)}), MakeArray({Div(v_L, Value(2.0)), Value(1.12), Value(0.02)}), MakeArray({Div(v_L, Value(2.0)), Value(0.92), Value(0.04)}), MakeArray({Sub(Div(v_L, Value(2.0)), Value(3.6)), Value(0.88), Value(0.2)}), MakeArray({Sub(Div(v_L, Value(2.0)), Value(4.4)), Value(0.66), Value(0.2)}), MakeArray({Add(Div(Neg(v_L), Value(2.0)), Value(4.4)), Value(0.66), Value(0.2)}), MakeArray({Add(Div(Neg(v_L), Value(2.0)), Value(3.6)), Value(0.88), Value(0.2)}), MakeArray({Div(Neg(v_L), Value(2.0)), Value(0.92), Value(0.04)})}), Value(4.0)}), MakeArray(Args()), Mul(v_Side, Value(1.2)), Mul(v_Side, Value(1.29)), Value(0.012)});
}
}
{
Value t287_ = Iter(MakeArray({Neg(Value(1.0)), Value(1.0)}));
for (size_t t288_ = 0u; t288_ < Length(t287_); ++t288_) {
Value v_E = ElementAt(t287_, t288_);
CallMethod(v_A, K_Box, {Mul(v_E, (Sub(Div(v_L, Value(2.0)), Value(0.06)))), Value(1.02), Value(0.0), Value(0.12), Value(0.2), Value(2.5)});
}
}
CallMethod(v_Boxes, K_forEach, {MakeFn([=](const Value& Self_, Args A_) mutable -> Value {
Value v_B = A_[0];
Value v_I = A_[1];
{
Value t289_ = Iter(MakeArray({Neg(Value(1.0)), Value(1.0)}));
for (size_t t290_ = 0u; t290_ < Length(t289_); ++t290_) {
Value v_E = ElementAt(t289_, t290_);
{
Value t291_ = Iter(MakeArray({Neg(Value(1.0)), Value(1.0)}));
for (size_t t292_ = 0u; t292_ < Length(t291_); ++t292_) {
Value v_Side = ElementAt(t291_, t292_);
{
Value t293_ = Iter(MakeArray({Add(v_Y0, Value(0.06)), Sub(Add(v_Y0, v_Tall), Value(0.06))}));
for (size_t t294_ = 0u; t294_ < Length(t293_); ++t294_) {
Value v_Y = ElementAt(t293_, t294_);
{
Set(v_A, K_Finish, GetIndex(v_Paints, v_I));
CallMethod(v_A, K_Box, {Add(Get(v_B, K_X), Mul(v_E, (Sub(Div(Get(v_B, K_L), Value(2.0)), Value(0.09))))), v_Y, Mul(v_Side, Value(1.14)), Value(0.18), Value(0.12), Value(0.17), Value(0.012)});
Set(v_A, K_Finish, Get(g_Finishes, K_Grille));
CallMethod(v_A, K_Box, {Add(Get(v_B, K_X), Mul(v_E, (Sub(Div(Get(v_B, K_L), Value(2.0)), Value(0.09))))), v_Y, Mul(v_Side, Value(1.227)), Value(0.08), Value(0.05), Value(0.004), Value(0.0)});
}
}
}
}
}
}
}
Set(v_A, K_Finish, GetIndex(v_Paints, v_I));
{
Value t295_ = Iter(MakeArray({Neg(Value(1.0)), Value(1.0)}));
for (size_t t296_ = 0u; t296_ < Length(t295_); ++t296_) {
Value v_E = ElementAt(t295_, t296_);
{
Value t297_ = Iter(MakeArray({Neg(Value(1.0)), Value(1.0)}));
for (size_t t298_ = 0u; t298_ < Length(t297_); ++t298_) {
Value v_Side = ElementAt(t297_, t298_);
CallMethod(v_A, K_Box, {Add(Get(v_B, K_X), Mul(v_E, (Sub(Div(Get(v_B, K_L), Value(2.0)), Value(0.05))))), Add(v_Y0, Div(v_Tall, Value(2.0))), Mul(v_Side, Value(1.17)), Value(0.1), Sub(v_Tall, Value(0.2)), Value(0.1), Value(0.014)});
}
}
}
}
Set(v_A, K_Finish, Get(g_Finishes, K_Galvanised));
Value v_Dx = Sub(Sub(Get(v_B, K_X), Div(Get(v_B, K_L), Value(2.0))), Value(0.035));
{
Value t299_ = Iter(MakeArray({Neg(Value(0.95)), Neg(Value(0.38)), Value(0.38), Value(0.95)}));
for (size_t t300_ = 0u; t300_ < Length(t299_); ++t300_) {
Value v_Z = ElementAt(t299_, t300_);
{
CallMethod(v_A, K_Cylinder, {MakeArray({v_Dx, Add(v_Y0, Value(0.1)), v_Z}), MakeArray({v_Dx, Sub(Add(v_Y0, v_Tall), Value(0.1)), v_Z}), Value(0.017), Value(9.0)});
CallMethod(v_A, K_Box, {v_Dx, Add(v_Y0, Value(1.05)), Add(v_Z, Value(0.1)), Value(0.03), Value(0.035), Value(0.3), Value(0.006)});
{
Value t301_ = Iter(MakeArray({Value(0.3), Value(0.9), Value(1.7), Value(2.2)}));
for (size_t t302_ = 0u; t302_ < Length(t301_); ++t302_) {
Value v_Y = ElementAt(t301_, t302_);
CallMethod(v_A, K_Box, {Add(v_Dx, Value(0.008)), Add(v_Y0, v_Y), v_Z, Value(0.035), Value(0.06), Value(0.09), Value(0.006)});
}
}
}
}
}
return Value();
})});
return Value();
})});
return Value();
})}});
g_Fraction = MakeFn([=](const Value& Self_, Args A_) mutable -> Value {
Value v_X = A_[0];
return Sub(P2{v_X, Math_floor({v_X})});
return Value();
});
g_SeedPhase = MakeFn([=](const Value& Self_, Args A_) mutable -> Value {
Value v_Seed = A_[0];
Value v_Step = A_[1];
Value v_Offset = A_[2];
if (IsUndef(v_Offset)) v_Offset = Value(0.0);
return Call(g_Fraction, Value(), {Add(Mul(Mod(v_Seed, Value(1048576.0)), v_Step), v_Offset)});
return Value();
});
g_Places = MakeArray({S_91, S_92, S_93, S_94, S_95, S_96, S_97, S_98, S_99, S_100, S_101, S_102, S_103, S_104, S_105, S_106, S_107, S_108, S_109, S_110, S_111, S_112, S_113, S_114});
g_Endings = MakeObject({{K_PreWar, MakeArray({S_115, S_116, S_117, S_118, S_119, S_120})}, {K_PostWar, MakeArray({S_121, S_122, S_123, S_124, S_125, S_126})}, {K_Modern, MakeArray({S_127, S_128, S_129, S_130, S_131, S_132})}, {K_Tram, MakeArray({S_133, S_134, S_135, S_136, S_137, S_138})}});
g_VividSchemes = MakeArray({MakeObject({{K_Body, MakeArray({Value(0.78), Value(0.07), Value(0.06)})}, {K_Second, MakeArray({Value(0.94), Value(0.9), Value(0.78)})}, {K_Stripe, MakeArray({Value(0.96), Value(0.74), Value(0.1)})}}), MakeObject({{K_Body, MakeArray({Value(0.05), Value(0.2), Value(0.72)})}, {K_Second, MakeArray({Value(0.98), Value(0.78), Value(0.08)})}, {K_Stripe, MakeArray({Value(0.95), Value(0.95), Value(0.93)})}}), MakeObject({{K_Body, MakeArray({Value(0.02), Value(0.6), Value(0.62)})}, {K_Second, MakeArray({Value(0.95), Value(0.95), Value(0.93)})}, {K_Stripe, MakeArray({Value(0.95), Value(0.35), Value(0.1)})}}), MakeObject({{K_Body, MakeArray({Value(0.96), Value(0.42), Value(0.04)})}, {K_Second, MakeArray({Value(0.16), Value(0.17), Value(0.2)})}, {K_Stripe, MakeArray({Value(0.95), Value(0.95), Value(0.93)})}}), MakeObject({{K_Body, MakeArray({Value(0.78), Value(0.06), Value(0.42)})}, {K_Second, MakeArray({Value(0.8), Value(0.82), Value(0.84)})}, {K_Stripe, MakeArray({Value(0.1), Value(0.1), Value(0.12)})}}), MakeObject({{K_Body, MakeArray({Value(0.5), Value(0.8), Value(0.08)})}, {K_Second, MakeArray({Value(0.05), Value(0.1), Value(0.32)})}, {K_Stripe, MakeArray({Value(0.95), Value(0.95), Value(0.93)})}}), MakeObject({{K_Body, MakeArray({Value(0.36), Value(0.12), Value(0.66)})}, {K_Second, MakeArray({Value(0.93), Value(0.72), Value(0.16)})}, {K_Stripe, MakeArray({Value(0.95), Value(0.95), Value(0.93)})}}), MakeObject({{K_Body, MakeArray({Value(0.98), Value(0.76), Value(0.05)})}, {K_Second, MakeArray({Value(0.08), Value(0.08), Value(0.09)})}, {K_Stripe, MakeArray({Value(0.8), Value(0.1), Value(0.08)})}}), MakeObject({{K_Body, MakeArray({Value(0.2), Value(0.62), Value(0.92)})}, {K_Second, MakeArray({Value(0.96), Value(0.36), Value(0.3)})}, {K_Stripe, MakeArray({Value(0.97), Value(0.96), Value(0.9)})}}), MakeObject({{K_Body, MakeArray({Value(0.02), Value(0.5), Value(0.26)})}, {K_Second, MakeArray({Value(0.95), Value(0.9), Value(0.72)})}, {K_Stripe, MakeArray({Value(0.9), Value(0.7), Value(0.12)})}}), MakeObject({{K_Body, MakeArray({Value(0.7), Value(0.04), Value(0.16)})}, {K_Second, MakeArray({Value(0.06), Value(0.12), Value(0.36)})}, {K_Stripe, MakeArray({Value(0.92), Value(0.8), Value(0.4)})}}), MakeObject({{K_Body, MakeArray({Value(0.0), Value(0.42), Value(0.48)})}, {K_Second, MakeArray({Value(0.98), Value(0.52), Value(0.1)})}, {K_Stripe, MakeArray({Value(0.96), Value(0.95), Value(0.9)})}})});
g_NoseRows = MakeObject({{K_Wedge, MakeArray({MakeArray({Value(0.0), Value(1.0), Value(0.0), Value(1.0), Value(0.0)}), MakeArray({Value(0.17), Value(0.965), Value(0.0), Value(0.99), Value(0.03)}), MakeArray({Value(0.37), Value(0.82), Value(0.0), Value(0.955), Value(0.12)}), MakeArray({Value(0.55), Value(0.62), Value(0.004), Value(0.875), Value(0.24)}), MakeArray({Value(0.76), Value(0.44), Value(0.02), Value(0.7), Value(0.42)}), MakeArray({Value(0.92), Value(0.315), Value(0.05), Value(0.42), Value(0.62)}), MakeArray({Value(1.0), Value(0.17), Value(0.13), Value(0.0), Value(0.75)})})}, {K_Duckbill, MakeArray({MakeArray({Value(0.0), Value(1.0), Value(0.0), Value(1.0), Value(0.0)}), MakeArray({Value(0.13), Value(0.95), Value(0.0), Value(0.992), Value(0.04)}), MakeArray({Value(0.27), Value(0.79), Value(0.0), Value(0.968), Value(0.16)}), MakeArray({Value(0.45), Value(0.6), Value(0.0), Value(0.925), Value(0.28)}), MakeArray({Value(0.7), Value(0.45), Value(0.006), Value(0.83), Value(0.42)}), MakeArray({Value(0.9), Value(0.325), Value(0.03), Value(0.59), Value(0.6)}), MakeArray({Value(1.0), Value(0.16), Value(0.13), Value(0.0), Value(0.8)})})}, {K_Bulldog, MakeArray({MakeArray({Value(0.0), Value(1.0), Value(0.0), Value(1.0), Value(0.0)}), MakeArray({Value(0.16), Value(0.99), Value(0.0), Value(0.998), Value(0.0)}), MakeArray({Value(0.37), Value(0.79), Value(0.0), Value(0.965), Value(0.06)}), MakeArray({Value(0.47), Value(0.675), Value(0.0), Value(0.935), Value(0.12)}), MakeArray({Value(0.68), Value(0.64), Value(0.0), Value(0.87), Value(0.24)}), MakeArray({Value(0.89), Value(0.55), Value(0.0), Value(0.67), Value(0.42)}), MakeArray({Value(1.0), Value(0.3), Value(0.08), Value(0.0), Value(0.6)})})}});
g_BluntExponents = MakeObject({{K_Wall, MakeArray({Value(2.0), Value(26.0), Value(30.0)})}, {K_Bowed, MakeArray({Value(2.0), Value(7.0), Value(16.0)})}, {K_Tram, MakeArray({Value(2.1), Value(4.4), Value(9.0)})}, {K_Cab, MakeArray({Value(2.2), Value(6.5), Value(10.0)})}, {K_Round, MakeArray({Value(2.0), Value(2.3), Value(5.0)})}, {K_Dish, MakeArray({Value(2.0), Value(2.0), Value(2.0)})}});
g_SeatFabrics = MakeArray({MakeArray({Value(0.18), Value(0.28), Value(0.45)}), MakeArray({Value(0.45), Value(0.13), Value(0.12)}), MakeArray({Value(0.15), Value(0.34), Value(0.26)}), MakeArray({Value(0.52), Value(0.36), Value(0.16)}), MakeArray({Value(0.3), Value(0.22), Value(0.36)}), MakeArray({Value(0.2), Value(0.22), Value(0.25)}), MakeArray({Value(0.12), Value(0.38), Value(0.42)})});
g_Wall = MakeFn([=](const Value& Self_, Args A_) mutable -> Value {
Value v_Reach = A_[0];
if (IsUndef(v_Reach)) v_Reach = Value(0.12);
return (MakeObject({{K_Style, S_59}, {K_Reach, v_Reach}}));
return Value();
});
g_SideLettering = MakeFn([=](const Value& Self_, Args A_) mutable -> Value {
Value v_X = A_[0];
Value v_Y = A_[1];
Value v_Height = A_[2];
if (IsUndef(v_Height)) v_Height = Value(0.26);
return MakeArray({MakeObject({{K_Category, S_70}, {K_X, v_X}, {K_Y, v_Y}, {K_Height, v_Height}, {K_Side, Value(0.0)}})});
return Value();
});
g_PassengerCars = MakeObject({{K_HeavyweightCoach, MakeFn([=](const Value& This, Args A_) mutable -> Value {
Value v_D = A_[0];
Value v_Index = A_[1];
Value v_G = Get(v_D, K_Genes);
Value v_Length = CallMethod(MethodCall{CallMethod(Get(v_D, K_Stream), K_Branch, {S_161}), K_Range, {Value(22.4), Value(24.8)}});
Value v_O = F_StandardOptions(Value(), {v_D, S_162, v_Length, MakeArray({MakeObject({{K_X, Sub(Div(v_Length, Value(2.0)), Value(0.85))}, {K_Width, Value(0.82)}}), MakeObject({{K_X, Add(Div(Neg(v_Length), Value(2.0)), Value(0.85))}, {K_Width, Value(0.82)}})}), Value(3.4)});
Value v_Truss = CallMethod(MethodCall{CallMethod(Get(v_D, K_Stream), K_Branch, {S_163}), K_Chance, {Value(0.5)}});
return F_PassengerBody(Value(), {v_G, ([&]() -> Value { Value o_ = NewObject(); Assign(o_, v_O); Set(o_, K_TrussRods, v_Truss); Set(o_, K_Layout, (SEq(Mod(v_Index, Value(3.0)), Value(2.0)) ? Value(S_35) : Value(S_160))); Set(o_, K_Lettering, MakeArray(SpreadList({{Get(v_O, K_Lettering), true}, {Call(g_SideLettering, Value(), {Value(0.0), Sub(Get(v_G, K_CantrailY), Value(0.13)), Value(0.19)}), true}}))); Set(o_, K_Extra, MakeFn([=](const Value& This, Args A_) mutable -> Value {
Value v_A = A_[0];
Value v__Glass = A_[1];
Value v_Hull = A_[2];
Value v_Half = MakeFn([=](const Value& Self_, Args A_) mutable -> Value {
Value v_Y = A_[0];
return F_HalfWidthAt(Value(), {Get(v_Hull, K_Section), v_Y});
return Value();
});
F_RowOfRivets(Value(), {v_A, v_G, v_Half, Add(Div(Neg(v_Length), Value(2.0)), Value(0.3)), Sub(Div(v_Length, Value(2.0)), Value(0.3)), MakeArray({Add(Get(v_G, K_SillY), Value(0.12)), Sub(Get(v_G, K_WindowLow), Value(0.11)), Add(Add(Get(v_G, K_WindowHigh), Get(v_G, K_WindowArch)), Value(0.12))}), Value(0.115)});
Set(v_A, K_Finish, Get(g_Finishes, K_Paint));
{
Value t342_ = Iter(MakeArray({Neg(Value(1.0)), Value(1.0)}));
for (size_t t343_ = 0u; t343_ < Length(t342_); ++t343_) {
Value v_Side = ElementAt(t342_, t343_);
CallMethod(v_A, K_Box, {Value(0.0), Sub(Get(v_G, K_WindowLow), Value(0.055)), Mul(P2{v_Side, (Add(P2{Call(v_Half, Value(), {Sub(Get(v_G, K_WindowLow), Value(0.055))}), Value(0.008)}))}), Sub(v_Length, Value(0.5)), Value(0.045), Value(0.028), Value(0.008)});
}
}
F_TorpedoVents(Value(), {v_A, Add(Div(Neg(v_Length), Value(2.0)), Value(1.6)), Sub(Div(v_Length, Value(2.0)), Value(1.6)), (Truthy(Get(v_G, K_Clerestory)) ? Value(Add(Sub(Get(v_G, K_RoofY), Get(Get(v_G, K_Clerestory), K_Height)), Value(0.03))) : Value(Sub(Get(v_G, K_RoofY), Value(0.16)))), (Truthy(Get(v_G, K_Clerestory)) ? Value(Add(Div(Get(Get(v_G, K_Clerestory), K_Width), Value(2.0)), Value(0.24))) : Value(Value(0.55))), Value(2.3), Get(g_Finishes, K_RoofEquipment)});
F_TorpedoVents(Value(), {v_A, Add(Div(Neg(v_Length), Value(2.0)), Value(2.6)), Sub(Div(v_Length, Value(2.0)), Value(1.6)), (Truthy(Get(v_G, K_Clerestory)) ? Value(Add(Sub(Get(v_G, K_RoofY), Get(Get(v_G, K_Clerestory), K_Height)), Value(0.03))) : Value(Sub(Get(v_G, K_RoofY), Value(0.16)))), (Truthy(Get(v_G, K_Clerestory)) ? Value(Sub(Div(Neg(Get(Get(v_G, K_Clerestory), K_Width)), Value(2.0)), Value(0.24))) : Value(Neg(Value(0.55)))), Value(2.3), Get(g_Finishes, K_RoofEquipment)});
return Value();
})); return o_; }())});
return Value();
})}, {K_StreamlinedCoach, MakeFn([=](const Value& This, Args A_) mutable -> Value {
Value v_D = A_[0];
Value v_Index = A_[1];
Value v_G = Get(v_D, K_Genes);
Value v_Length = CallMethod(MethodCall{CallMethod(Get(v_D, K_Stream), K_Branch, {S_161}), K_Range, {Value(24.2), Value(25.9)}});
Value v_O = F_StandardOptions(Value(), {v_D, S_164, v_Length, (Truthy(Mod(v_Index, Value(2.0))) ? Value(MakeArray({MakeObject({{K_X, Sub(Div(v_Length, Value(2.0)), Value(1.05))}, {K_Width, Value(0.86)}})})) : Value(MakeArray({MakeObject({{K_X, Add(Div(Neg(v_Length), Value(2.0)), Value(1.05))}, {K_Width, Value(0.86)}}), MakeObject({{K_X, Sub(Div(v_Length, Value(2.0)), Value(1.05))}, {K_Width, Value(0.86)}})}))), Value(3.6)});
return F_PassengerBody(Value(), {v_G, ([&]() -> Value { Value o_ = NewObject(); Assign(o_, v_O); Set(o_, K_Lettering, MakeArray(SpreadList({{Get(v_O, K_Lettering), true}, {Call(g_SideLettering, Value(), {Value(0.0), Sub(Get(v_G, K_CantrailY), Value(0.1)), Value(0.2)}), true}}))); Set(o_, K_Extra, MakeFn([=](const Value& This, Args A_) mutable -> Value {
Value v_A = A_[0];
Value v__Glass = A_[1];
Value v__Hull = A_[2];
Value v_S = A_[3];
F_RoofUnit(Value(), {v_A, Mul(Neg(v_Length), Value(0.22)), Get(v_G, K_RoofY), Value(1.7), Value(1.3), Value(0.13), Get(g_Finishes, K_Aluminium), Value(0.0)});
F_TorpedoVents(Value(), {v_A, Value(0.0), Mul(v_Length, Value(0.4)), Sub(Get(v_G, K_RoofY), Value(0.03)), Value(0.0), CallMethod(v_S, K_Range, {Value(2.4), Value(3.6)}), Get(g_Finishes, K_Aluminium)});
return Value();
})); return o_; }())});
return Value();
})}, {K_ObservationCar, MakeFn([=](const Value& This, Args A_) mutable -> Value {
Value v_D = A_[0];
Value v_G = Get(v_D, K_Genes);
Value v_Length = Value(25.2);
Value v_O = F_StandardOptions(Value(), {v_D, S_165, v_Length, MakeArray({MakeObject({{K_X, Sub(Div(v_Length, Value(2.0)), Value(1.05))}, {K_Width, Value(0.86)}})}), Value(3.7)});
return F_PassengerBody(Value(), {v_G, ([&]() -> Value { Value o_ = NewObject(); Assign(o_, v_O); Set(o_, K_Rear, MakeObject({{K_Style, S_43}, {K_Reach, Value(2.1)}})); Set(o_, K_Lettering, MakeArray(SpreadList({{Get(v_O, K_Lettering), true}, {Call(g_SideLettering, Value(), {Value(2.0), Sub(Get(v_G, K_CantrailY), Value(0.1)), Value(0.2)}), true}}))); Set(o_, K_Extra, MakeFn([=](const Value& This, Args A_) mutable -> Value {
Value v_A = A_[0];
Value v__Glass = A_[1];
Value v_Hull = A_[2];
Value v_Tail = Get(CallMethod(v_Hull, K_FrontPoint, {Value(0.0), Sub(Get(v_G, K_RoofY), Value(0.62)), Neg(Value(1.0))}), K_Point);
F_Lamp(Value(), {v_A, MakeArray({Sub(GetIndex(v_Tail, Value(0.0)), Value(0.02)), Sub(Get(v_G, K_RoofY), Value(0.62)), Value(0.0)}), Neg(Value(1.0)), Value(0.11), Get(g_Finishes, K_LampRed), Get(g_Finishes, K_Chrome)});
return Value();
})); return o_; }())});
return Value();
})}, {K_ExpressCoach, MakeFn([=](const Value& This, Args A_) mutable -> Value {
Value v_D = A_[0];
Value v_Index = A_[1];
Value v_G = Get(v_D, K_Genes);
Value v_Length = CallMethod(MethodCall{CallMethod(Get(v_D, K_Stream), K_Branch, {S_161}), K_Range, {Value(23.4), Value(26.4)}});
Value v_O = F_StandardOptions(Value(), {v_D, S_166, v_Length, MakeArray({MakeObject({{K_X, Sub(Div(v_Length, Value(2.0)), Value(0.92))}, {K_Width, Value(0.8)}}), MakeObject({{K_X, Add(Div(Neg(v_Length), Value(2.0)), Value(0.92))}, {K_Width, Value(0.8)}})}), Value(3.7)});
return F_PassengerBody(Value(), {v_G, ([&]() -> Value { Value o_ = NewObject(); Assign(o_, v_O); Set(o_, K_Layout, (Truthy(Mod(v_Index, Value(2.0))) ? Value(S_35) : Value(S_160))); Set(o_, K_Lettering, MakeArray(SpreadList({{Get(v_O, K_Lettering), true}, {MakeObject({{K_Category, S_74}, {K_X, Mul(v_Length, Value(0.37))}, {K_Y, Sub(Get(v_G, K_WindowLow), Value(0.42))}, {K_Height, Value(0.42)}, {K_Side, Value(0.0)}}), false}}))); Set(o_, K_Extra, MakeFn([=](const Value& This, Args A_) mutable -> Value {
Value v_A = A_[0];
Set(v_A, K_Finish, Get(g_Finishes, K_RoofEquipment));
{
Value t344_ = Iter(MakeArray({Mul(Neg(v_Length), Value(0.3)), Mul(v_Length, Value(0.3))}));
for (size_t t345_ = 0u; t345_ < Length(t344_); ++t345_) {
Value v_X = ElementAt(t344_, t345_);
F_RoofUnit(Value(), {v_A, v_X, Sub(Get(v_G, K_RoofY), Value(0.02)), Value(1.5), Value(1.1), Value(0.16), Get(g_Finishes, K_RoofEquipment), Value(1.0)});
}
}
Set(v_A, K_Finish, Get(g_Finishes, K_Rubber));
{
Value t346_ = Iter(MakeArray({Neg(Value(1.0)), Value(1.0)}));
for (size_t t347_ = 0u; t347_ < Length(t346_); ++t347_) {
Value v_E = ElementAt(t346_, t347_);
{
Value t348_ = Iter(MakeArray({Neg(Value(0.62)), Value(0.62)}));
for (size_t t349_ = 0u; t349_ < Length(t348_); ++t349_) {
Value v_Z = ElementAt(t348_, t349_);
CallMethod(v_A, K_Cylinder, {MakeArray({Add(Div(Mul(v_E, v_Length), Value(2.0)), Mul(v_E, Value(0.02))), Add(Get(v_G, K_FloorY), Value(0.1)), v_Z}), MakeArray({Add(Div(Mul(v_E, v_Length), Value(2.0)), Mul(v_E, Value(0.02))), Add(Get(v_G, K_FloorY), Value(2.1)), v_Z}), Value(0.09), Value(14.0)});
}
}
}
}
return Value();
})); return o_; }())});
return Value();
})}, {K_UnitCab, MakeFn([=](const Value& This, Args A_) mutable -> Value {
Value v_D = A_[0];
Value v_Index = A_[1];
Value v_Trailing = A_[2];
if (IsUndef(v_Trailing)) v_Trailing = Value(false);
Value();
Value v_G = Get(v_D, K_Genes);
Value v_S = CallMethod(Get(v_D, K_Stream), K_Branch, {S_167});
Value v_Length = Add(P2{CallMethod(v_S, K_Range, {Value(20.5), Value(24.5)}), Mul(Get(Get(v_D, K_Nose), K_Reach), Value(0.4))});
Value v_DoorWidth = (SEq(Get(v_G, K_Era), S_30) ? Value(Value(1.32)) : Value(Value(0.9)));
Value v_Doors = MakeArray({MakeObject({{K_X, Mul(v_Length, Value(0.1))}, {K_Width, v_DoorWidth}}), MakeObject({{K_X, Mul(Neg(v_Length), Value(0.28))}, {K_Width, v_DoorWidth}})});
Value v_O = F_StandardOptions(Value(), {v_D, S_168, v_Length, v_Doors, Value(3.3)});
Value v_Style = CallMethod(v_S, K_Integer, {Value(0.0), Value(1.0)});
Value v_Flip = (Truthy(v_Trailing) ? Value(Neg(Value(1.0))) : Value(Value(1.0)));
return F_PassengerBody(Value(), {v_G, ([&]() -> Value { Value o_ = NewObject(); Assign(o_, v_O); Set(o_, K_Doors, CallMethod(v_Doors, K_map, {MakeFn([=](const Value& Self_, Args A_) mutable -> Value {
Value v_Door = A_[0];
return (([&]() -> Value { Value o_ = NewObject(); Assign(o_, v_Door); Set(o_, K_X, Mul(Get(v_Door, K_X), v_Flip)); return o_; }()));
return Value();
})})); Set(o_, K_Front, (Truthy(v_Trailing) ? Value(Call(g_Wall, Value(), Args())) : Value(Get(v_D, K_Nose)))); Set(o_, K_Rear, (Truthy(v_Trailing) ? Value(Get(v_D, K_Nose)) : Value(Call(g_Wall, Value(), Args())))); Set(o_, K_CabFront, Value(!Truthy(v_Trailing))); Set(o_, K_CabRear, v_Trailing); Set(o_, K_OpenRear, ([&]() -> Value { Value l_ = Value(!Truthy(v_Trailing)); if (!Truthy(l_)) return l_; return Value(SEq(Get(v_D, K_Gangway), S_169)); }())); Set(o_, K_OpenFront, ([&]() -> Value { Value l_ = v_Trailing; if (!Truthy(l_)) return l_; return Value(SEq(Get(v_D, K_Gangway), S_169)); }())); Set(o_, K_Couplings, (Truthy(v_Trailing) ? Value(MakeObject({{K_Front, Get(v_D, K_Coupling)}, {K_Rear, S_170}})) : Value(MakeObject({{K_Front, S_170}, {K_Rear, Get(v_D, K_Coupling)}})))); Set(o_, K_BogieX, MakeArray({Sub(Div(v_Length, Value(2.0)), ((Truthy(v_Trailing) ? Value(Value(3.0)) : Value(Add(Value(3.0), Mul(Get(Get(v_D, K_Nose), K_Reach), Value(0.55))))))), Add(Div(Neg(v_Length), Value(2.0)), ((Truthy(v_Trailing) ? Value(Add(Value(3.0), Mul(Get(Get(v_D, K_Nose), K_Reach), Value(0.55)))) : Value(Value(3.0)))))})); Set(o_, K_WireContact, Value(false)); Set(o_, K_Lettering, MakeArray(SpreadList({{Get(v_O, K_Lettering), true}, {Call(g_SideLettering, Value(), {Mul(Mul(Neg(v_Length), Value(0.09)), v_Flip), Add(Get(v_G, K_WindowHigh), ((Truthy(Get(v_G, K_UpperWindows)) ? Value(Value(0.24)) : Value(Value(0.17))))), Value(0.2)}), true}, {MakeObject({{K_Category, S_89}, {K_X, Sub(Mul(Mul(v_Length, Value(0.42)), v_Flip), Mul(Mul(Get(Get(v_D, K_Nose), K_Reach), Value(0.5)), v_Flip))}, {K_Y, Sub(Get(v_G, K_WindowLow), Value(0.4))}, {K_Height, Value(0.2)}, {K_Side, Value(0.0)}}), false}}))); Set(o_, K_Extra, MakeFn([=](const Value& This, Args A_) mutable -> Value {
Value v_A = A_[0];
{
Value t350_ = Iter((Truthy(v_Style) ? Value(MakeArray({Mul(Neg(v_Length), Value(0.2)), Mul(v_Length, Value(0.12))})) : Value(MakeArray({Mul(Neg(v_Length), Value(0.02))}))));
for (size_t t351_ = 0u; t351_ < Length(t350_); ++t351_) {
Value v_X = ElementAt(t350_, t351_);
F_RoofUnit(Value(), {v_A, v_X, Get(v_G, K_RoofY), Value(3.1), Value(1.9), Value(0.3), Get(g_Finishes, K_RoofEquipment), Value(2.0)});
}
}
Set(v_A, K_Finish, Get(g_Finishes, K_BlackEnamel));
CallMethod(v_A, K_Box, {Mul(v_Flip, (Sub(Sub(Div(v_Length, Value(2.0)), Get(Get(v_D, K_Nose), K_Reach)), Value(0.5)))), Add(Get(v_G, K_RoofY), Value(0.09)), Value(0.3), Value(0.32), Value(0.12), Value(0.06), Value(0.02)});
Set(v_A, K_Finish, Get(g_Finishes, K_DisplayAmber));
Value v_Shown = Mul(P2{v_Flip, (Add(P2{Sub(Div(v_Length, Value(2.0)), Get(Get(v_D, K_Nose), K_Reach)), Math_min({Value(0.12), Mul(Get(Get(v_D, K_Nose), K_Reach), Value(0.1))})}))});
if (Lt(Get(Get(v_D, K_Nose), K_Reach), Value(2.6))) {
CallMethod(v_A, K_Box, {v_Shown, Sub(Get(v_G, K_CantrailY), Value(0.16)), Value(0.0), Value(0.03), Value(0.16), Value(1.15), Value(0.0)});
}
return Value();
})); return o_; }())});
return Value();
})}, {K_UnitTrailer, MakeFn([=](const Value& This, Args A_) mutable -> Value {
Value v_D = A_[0];
Value v_Index = A_[1];
Value v_G = Get(v_D, K_Genes);
Value v_Length = CallMethod(MethodCall{CallMethod(Get(v_D, K_Stream), K_Branch, {S_171}), K_Range, {Value(19.5), Value(24.2)}});
Value v_DoorWidth = (SEq(Get(v_G, K_Era), S_30) ? Value(Value(1.32)) : Value(Value(0.9)));
Value v_Powered = Value(SEq(Mod(v_Index, Value(2.0)), Value(1.0)));
Value v_O = F_StandardOptions(Value(), {v_D, (Truthy(v_Powered) ? Value(S_172) : Value(S_173)), v_Length, MakeArray({MakeObject({{K_X, Mul(v_Length, Value(0.24))}, {K_Width, v_DoorWidth}}), MakeObject({{K_X, Mul(Neg(v_Length), Value(0.24))}, {K_Width, v_DoorWidth}})}), Value(3.0)});
Value v_Open = Value(SEq(Get(v_D, K_Gangway), S_169));
return F_PassengerBody(Value(), {v_G, ([&]() -> Value { Value o_ = NewObject(); Assign(o_, v_O); Set(o_, K_OpenFront, v_Open); Set(o_, K_OpenRear, v_Open); Set(o_, K_WireContact, v_Powered); Set(o_, K_Lettering, MakeArray(SpreadList({{Get(v_O, K_Lettering), true}, {Call(g_SideLettering, Value(), {Value(0.0), Add(Get(v_G, K_WindowHigh), ((Truthy(Get(v_G, K_UpperWindows)) ? Value(Value(0.24)) : Value(Value(0.17))))), Value(0.2)}), true}}))); Set(o_, K_Extra, MakeFn([=](const Value& This, Args A_) mutable -> Value {
Value v_A = A_[0];
if (Truthy(v_Powered)) {
{
F_ConstructPantograph(Value(), {v_A, Mul(v_Length, Value(0.26)), Get(v_G, K_RoofY), Get(v_G, K_WireY), S_31, Value(true), Get(g_Finishes, K_SignalRed)});
F_RoofUnit(Value(), {v_A, Mul(Neg(v_Length), Value(0.08)), Get(v_G, K_RoofY), Value(3.4), Value(1.9), Value(0.32), Get(g_Finishes, K_RoofEquipment), Value(3.0)});
F_RoofUnit(Value(), {v_A, Mul(Neg(v_Length), Value(0.32)), Get(v_G, K_RoofY), Value(2.1), Value(1.7), Value(0.26), Get(g_Finishes, K_Galvanised), Value(0.0)});
}
} else {
{
Value t352_ = Iter(MakeArray({Mul(Neg(v_Length), Value(0.26)), Mul(v_Length, Value(0.2))}));
for (size_t t353_ = 0u; t353_ < Length(t352_); ++t353_) {
Value v_X = ElementAt(t352_, t353_);
F_RoofUnit(Value(), {v_A, v_X, Get(v_G, K_RoofY), Value(2.9), Value(1.9), Value(0.3), Get(g_Finishes, K_RoofEquipment), Value(2.0)});
}
}
}
return Value();
})); return o_; }())});
return Value();
})}, {K_MetroCar, MakeFn([=](const Value& This, Args A_) mutable -> Value {
Value v_D = A_[0];
Value v_Index = A_[1];
Value v_Total = A_[2];
Value v_G = Get(v_D, K_Genes);
Value v_Length = CallMethod(MethodCall{CallMethod(Get(v_D, K_Stream), K_Branch, {S_137}), K_Range, {Value(16.8), Value(19.6)}});
Value v_DoorCount = CallMethod(MethodCall{CallMethod(Get(v_D, K_Stream), K_Branch, {S_174}), K_Integer, {Value(3.0), Value(4.0)}});
Value v_Doors = Array_from({MakeObject({{K_length, v_DoorCount}}), MakeFn([=](const Value& Self_, Args A_) mutable -> Value {
Value v__ = A_[0];
Value v_K = A_[1];
return (MakeObject({{K_X, Mul((Sub(Div((Add(v_K, Value(0.5))), v_DoorCount), Value(0.5))), (Sub(v_Length, Value(2.4))))}, {K_Width, Value(1.36)}}));
return Value();
})});
Value v_Lead = Value(SEq(v_Index, Value(0.0)));
Value v_Tail = Value(SEq(v_Index, Sub(v_Total, Value(1.0))));
Value v_O = F_StandardOptions(Value(), {v_D, ((Truthy(v_Lead) || Truthy(v_Tail)) ? Value(S_175) : Value(S_176)), v_Length, v_Doors, Value(2.7)});
Value v_Open = Value(SEq(Get(v_D, K_Gangway), S_169));
return F_PassengerBody(Value(), {v_G, ([&]() -> Value { Value o_ = NewObject(); Assign(o_, v_O); Set(o_, K_Layout, S_34); Set(o_, K_CabFront, v_Lead); Set(o_, K_CabRear, v_Tail); Set(o_, K_Front, (Truthy(v_Lead) ? Value(Get(v_D, K_Nose)) : Value(Call(g_Wall, Value(), Args())))); Set(o_, K_Rear, (Truthy(v_Tail) ? Value(Get(v_D, K_Nose)) : Value(Call(g_Wall, Value(), Args())))); Set(o_, K_OpenFront, ([&]() -> Value { Value l_ = Value(!Truthy(v_Lead)); if (!Truthy(l_)) return l_; return v_Open; }())); Set(o_, K_OpenRear, ([&]() -> Value { Value l_ = Value(!Truthy(v_Tail)); if (!Truthy(l_)) return l_; return v_Open; }())); Set(o_, K_Couplings, MakeObject({{K_Front, (Truthy(v_Lead) ? Value(S_170) : Value(Get(v_D, K_Coupling)))}, {K_Rear, (Truthy(v_Tail) ? Value(S_170) : Value(Get(v_D, K_Coupling)))}})); Set(o_, K_Lettering, MakeArray(SpreadList({{Get(v_O, K_Lettering), true}, {MakeObject({{K_Category, S_74}, {K_X, Mul(v_Length, Value(0.02))}, {K_Y, Sub(Get(v_G, K_WindowLow), Value(0.36))}, {K_Height, Value(0.36)}, {K_Side, Value(0.0)}}), false}}))); Set(o_, K_Extra, MakeFn([=](const Value& This, Args A_) mutable -> Value {
Value v_A = A_[0];
{
Value t354_ = Iter(MakeArray({Mul(Neg(v_Length), Value(0.25)), Mul(v_Length, Value(0.25))}));
for (size_t t355_ = 0u; t355_ < Length(t354_); ++t355_) {
Value v_X = ElementAt(t354_, t355_);
F_RoofUnit(Value(), {v_A, v_X, Sub(Get(v_G, K_RoofY), Value(0.03)), Value(2.3), Value(1.6), Value(0.17), Get(g_Finishes, K_RoofEquipment), Value(2.0)});
}
}
Set(v_A, K_Finish, Get(g_Finishes, K_DisplayAmber));
if ((Truthy(v_Lead) || Truthy(v_Tail))) {
CallMethod(v_A, K_Box, {Mul(((Truthy(v_Lead) ? Value(Value(1.0)) : Value(Neg(Value(1.0))))), (Add(Sub(Div(v_Length, Value(2.0)), Get(Get(v_D, K_Nose), K_Reach)), Value(0.06)))), Sub(Get(v_G, K_CantrailY), Value(0.14)), Value(0.0), Value(0.03), Value(0.15), Value(0.9), Value(0.0)});
}
return Value();
})); return o_; }())});
return Value();
})}, {K_HighSpeedPower, MakeFn([=](const Value& This, Args A_) mutable -> Value {
Value v_D = A_[0];
Value v__Index = A_[1];
Value v_Trailing = A_[2];
if (IsUndef(v_Trailing)) v_Trailing = Value(false);
Value v_G = Get(v_D, K_Genes);
Value v_Flip = (Truthy(v_Trailing) ? Value(Neg(Value(1.0))) : Value(Value(1.0)));
Value v_Length = Add(Value(20.4), Mul(Get(Get(v_D, K_Nose), K_Reach), Value(0.5)));
Value v_O = F_StandardOptions(Value(), {v_D, S_177, v_Length, MakeArray({MakeObject({{K_X, Mul(Mul(Neg(v_Length), Value(0.24)), v_Flip)}, {K_Width, Value(0.95)}})}), Value(3.2)});
return F_PassengerBody(Value(), {([&]() -> Value { Value o_ = NewObject(); Assign(o_, v_G); Set(o_, K_WindowPitch, Value(2.6)); Set(o_, K_WindowWidth, Value(0.9)); return o_; }()), ([&]() -> Value { Value o_ = NewObject(); Assign(o_, v_O); Set(o_, K_Front, (Truthy(v_Trailing) ? Value(Call(g_Wall, Value(), Args())) : Value(Get(v_D, K_Nose)))); Set(o_, K_Rear, (Truthy(v_Trailing) ? Value(Get(v_D, K_Nose)) : Value(Call(g_Wall, Value(), Args())))); Set(o_, K_CabFront, Value(!Truthy(v_Trailing))); Set(o_, K_CabRear, v_Trailing); Set(o_, K_OpenRear, Value(!Truthy(v_Trailing))); Set(o_, K_OpenFront, v_Trailing); Set(o_, K_BogieX, (Truthy(v_Trailing) ? Value(MakeArray({Sub(Div(v_Length, Value(2.0)), Value(3.0)), Add(Add(Div(Neg(v_Length), Value(2.0)), Value(3.2)), Mul(Get(Get(v_D, K_Nose), K_Reach), Value(0.62)))})) : Value(MakeArray({Sub(Sub(Div(v_Length, Value(2.0)), Value(3.2)), Mul(Get(Get(v_D, K_Nose), K_Reach), Value(0.62))), Add(Div(Neg(v_Length), Value(2.0)), Value(3.0))})))); Set(o_, K_Couplings, (Truthy(v_Trailing) ? Value(MakeObject({{K_Front, Get(v_D, K_Coupling)}, {K_Rear, S_170}})) : Value(MakeObject({{K_Front, S_170}, {K_Rear, Get(v_D, K_Coupling)}})))); Set(o_, K_WireContact, Value(true)); Set(o_, K_Windshield, MakeObject({{K_Low, Value(2.12)}, {K_High, Value(2.86)}, {K_Split, Value(1.0)}, {K_Margin, Value(0.6)}, {K_Taper, Value(0.2)}})); Set(o_, K_Lettering, MakeArray(SpreadList({{Get(v_O, K_Lettering), true}, {MakeObject({{K_Category, S_74}, {K_X, Mul(v_Flip, (Sub(Sub(Div(v_Length, Value(2.0)), Get(Get(v_D, K_Nose), K_Reach)), Value(1.7))))}, {K_Y, Sub(Get(v_G, K_WindowLow), Value(0.5))}, {K_Height, Value(0.5)}, {K_Side, Value(0.0)}}), false}, {Call(g_SideLettering, Value(), {Mul(Mul(v_Flip, v_Length), Value(0.02)), Add(Get(v_G, K_SillY), Value(0.62)), Value(0.34)}), true}}))); Set(o_, K_Extra, MakeFn([=](const Value& This, Args A_) mutable -> Value {
Value v_A = A_[0];
F_ConstructPantograph(Value(), {v_A, Mul(Mul(Neg(v_Flip), v_Length), Value(0.24)), Get(v_G, K_RoofY), Get(v_G, K_WireY), S_31, Value(!Truthy(v_Trailing)), Get(g_Finishes, K_TruckPaint)});
{
Value t356_ = Iter(MakeArray({Value(0.02), Value(0.17)}));
for (size_t t357_ = 0u; t357_ < Length(t356_); ++t357_) {
Value v_X = ElementAt(t356_, t357_);
F_RoofUnit(Value(), {v_A, Mul(Mul(v_Flip, v_Length), v_X), Sub(Get(v_G, K_RoofY), Value(0.03)), Value(2.2), Value(1.7), Value(0.18), Get(g_Finishes, K_RoofEquipment), Value(2.0)});
}
}
{
Value t358_ = Iter(MakeArray({Neg(Value(1.0)), Value(1.0)}));
for (size_t t359_ = 0u; t359_ < Length(t358_); ++t359_) {
Value v_Side = ElementAt(t358_, t359_);
F_LouvreBank(Value(), {v_A, Mul(Mul(v_Flip, v_Length), Value(0.08)), Add(Get(v_G, K_SillY), Value(1.95)), Mul(v_Side, (Add(Div(Get(v_G, K_Width), Value(2.0)), Value(0.004)))), v_Side, Value(1.7), Value(0.5), Get(g_Finishes, K_TruckPaint)});
}
}
return Value();
})); return o_; }())});
return Value();
})}, {K_HighSpeedTrailer, MakeFn([=](const Value& This, Args A_) mutable -> Value {
Value v_D = A_[0];
Value v_Index = A_[1];
Value v_G = Get(v_D, K_Genes);
Value v_Length = CallMethod(MethodCall{CallMethod(Get(v_D, K_Stream), K_Branch, {S_154}), K_Range, {Value(22.6), Value(24.8)}});
Value v_O = F_StandardOptions(Value(), {v_D, S_178, v_Length, MakeArray({MakeObject({{K_X, Sub(Div(v_Length, Value(2.0)), Value(1.5))}, {K_Width, Value(0.95)}})}), Value(3.2)});
return F_PassengerBody(Value(), {v_G, ([&]() -> Value { Value o_ = NewObject(); Assign(o_, v_O); Set(o_, K_OpenFront, Value(true)); Set(o_, K_OpenRear, Value(true)); Set(o_, K_Lettering, MakeArray(SpreadList({{Get(v_O, K_Lettering), true}, {(Truthy(Mod(v_Index, Value(2.0))) ? Value(Call(g_SideLettering, Value(), {Value(0.0), Add(Get(v_G, K_SillY), Value(0.56)), Value(0.32)})) : Value(MakeArray(Args()))), true}}))); Set(o_, K_Extra, MakeFn([=](const Value& This, Args A_) mutable -> Value {
Value v_A = A_[0];
{
Value t360_ = Iter(MakeArray({Mul(Neg(v_Length), Value(0.3)), Mul(v_Length, Value(0.24))}));
for (size_t t361_ = 0u; t361_ < Length(t360_); ++t361_) {
Value v_X = ElementAt(t360_, t361_);
F_RoofUnit(Value(), {v_A, v_X, Sub(Get(v_G, K_RoofY), Value(0.03)), Value(2.6), Value(1.7), Value(0.16), Get(g_Finishes, K_RoofEquipment), Value(2.0)});
}
}
return Value();
})); return o_; }())});
return Value();
})}, {K_HeritageTram, MakeFn([=](const Value& This, Args A_) mutable -> Value {
Value v_D = A_[0];
Value v_G = Get(v_D, K_Genes);
Value v_S = CallMethod(Get(v_D, K_Stream), K_Branch, {S_157});
Value v_Length = CallMethod(v_S, K_Range, {Value(8.4), Value(9.8)});
Value v_O = F_StandardOptions(Value(), {v_D, S_179, v_Length, MakeArray({MakeObject({{K_X, Sub(Div(v_Length, Value(2.0)), Value(1.05))}, {K_Width, Value(0.74)}}), MakeObject({{K_X, Add(Div(Neg(v_Length), Value(2.0)), Value(1.05))}, {K_Width, Value(0.74)}})}), Value(2.0)});
Value v_Pole = CallMethod(v_S, K_Chance, {Value(0.62)});
return F_PassengerBody(Value(), {v_G, ([&]() -> Value { Value o_ = NewObject(); Assign(o_, v_O); Set(o_, K_Front, MakeObject({{K_Style, S_85}, {K_Reach, CallMethod(v_S, K_Range, {Value(0.5), Value(0.8)})}})); Set(o_, K_Rear, MakeObject({{K_Style, S_85}, {K_Reach, CallMethod(v_S, K_Range, {Value(0.5), Value(0.8)})}})); Set(o_, K_CabFront, Value(true)); Set(o_, K_CabRear, Value(true)); Set(o_, K_BogieX, MakeArray({Value(0.0)})); Set(o_, K_AnchorX, MakeArray({Value(1.15), Neg(Value(1.15))})); Set(o_, K_Layout, S_34); Set(o_, K_Windshield, MakeObject({{K_Low, Get(v_G, K_WindowLow)}, {K_High, Add(Get(v_G, K_WindowHigh), Value(0.04))}, {K_Split, Value(3.0)}, {K_Margin, Value(0.24)}, {K_Taper, Value(0.0)}})); Set(o_, K_WireContact, Value(!Truthy(v_Pole))); Set(o_, K_Skirted, Value(false)); Set(o_, K_Lettering, MakeArray(SpreadList({{MakeObject({{K_Category, S_67}, {K_X, Value(0.0)}, {K_Y, Sub(Get(v_G, K_WindowLow), Value(0.36))}, {K_Height, Value(0.28)}, {K_Side, Value(0.0)}}), false}, {Call(g_SideLettering, Value(), {Value(0.0), Sub(Get(v_G, K_CantrailY), Value(0.09)), Value(0.12)}), true}}))); Set(o_, K_Extra, MakeFn([=](const Value& This, Args A_) mutable -> Value {
Value v_A = A_[0];
Value v__Glass = A_[1];
Value v_Hull = A_[2];
Value v_Half = MakeFn([=](const Value& Self_, Args A_) mutable -> Value {
Value v_Y = A_[0];
return F_HalfWidthAt(Value(), {Get(v_Hull, K_Section), v_Y});
return Value();
});
F_RowOfRivets(Value(), {v_A, v_G, v_Half, Add(Div(Neg(v_Length), Value(2.0)), Value(0.9)), Sub(Div(v_Length, Value(2.0)), Value(0.9)), MakeArray({Add(Get(v_G, K_SillY), Value(0.1)), Sub(Get(v_G, K_WindowLow), Value(0.12))}), Value(0.13)});
if (Truthy(v_Pole)) {
F_ConstructTrolleyPole(Value(), {v_A, Value(0.2), Sub(Get(v_G, K_RoofY), Value(0.02)), Get(v_G, K_WireY), Value(1.0)});
} else {
F_ConstructPantograph(Value(), {v_A, Value(0.0), Get(v_G, K_RoofY), Get(v_G, K_WireY), S_90, Value(true), Get(g_Finishes, K_SignalRed)});
}
{
Value t362_ = Iter(MakeArray({Neg(Value(1.0)), Value(1.0)}));
for (size_t t363_ = 0u; t363_ < Length(t362_); ++t363_) {
Value v_E = ElementAt(t362_, t363_);
{
Value v_Nose = Get(CallMethod(v_Hull, K_FrontPoint, {Value(0.0), Sub(Get(v_G, K_WindowLow), Value(0.4)), v_E}), K_Point);
F_Lamp(Value(), {v_A, MakeArray({Add(GetIndex(v_Nose, Value(0.0)), Mul(v_E, Value(0.04))), Sub(Get(v_G, K_WindowLow), Value(0.4)), Value(0.0)}), v_E, Value(0.15), Get(g_Finishes, K_LampWhite), Get(g_Finishes, K_Brass), Value(0.15)});
Set(v_A, K_Finish, Get(g_Finishes, K_CastSteel));
CallMethod(v_A, K_Box, {Mul(v_E, (Sub(Div(v_Length, Value(2.0)), Value(0.05)))), Value(0.42), Value(0.0), Value(0.09), Value(0.14), Value(1.7), Value(0.02)});
{
Value v_K = Neg(Value(5.0));
for (; Le(v_K, Value(5.0)); PostAdd(v_K, 1.0)) {
CallMethod(v_A, K_Cylinder, {MakeArray({Mul(v_E, (Sub(Div(v_Length, Value(2.0)), Value(0.05)))), Value(0.4), Mul(v_K, Value(0.15))}), MakeArray({Mul(v_E, (Add(Div(v_Length, Value(2.0)), Value(0.24)))), Value(0.14), Mul(v_K, Value(0.15))}), Value(0.013), Value(6.0)});
}
}
}
}
}
return Value();
})); return o_; }())});
return Value();
})}, {K_BogieTram, MakeFn([=](const Value& This, Args A_) mutable -> Value {
Value v_D = A_[0];
Value v_G = Get(v_D, K_Genes);
Value v_S = CallMethod(Get(v_D, K_Stream), K_Branch, {S_180});
Value v_Length = CallMethod(v_S, K_Range, {Value(12.8), Value(14.4)});
Value v_Streamlined = Value(!SEq(Get(v_G, K_Era), S_32));
Value v_O = F_StandardOptions(Value(), {v_D, (Truthy(v_Streamlined) ? Value(S_181) : Value(S_182)), v_Length, (Truthy(v_Streamlined) ? Value(MakeArray({MakeObject({{K_X, Mul(v_Length, Value(0.33))}, {K_Width, Value(1.2)}}), MakeObject({{K_X, Mul(Neg(v_Length), Value(0.05))}, {K_Width, Value(1.3)}})})) : Value(MakeArray({MakeObject({{K_X, Mul(v_Length, Value(0.36))}, {K_Width, Value(1.1)}}), MakeObject({{K_X, Value(0.0)}, {K_Width, Value(1.4)}}), MakeObject({{K_X, Mul(Neg(v_Length), Value(0.36))}, {K_Width, Value(1.1)}})}))), Value(3.1)});
Value v_Pole = CallMethod(v_S, K_Chance, {(Truthy(v_Streamlined) ? Value(Value(0.4)) : Value(Value(0.6)))});
return F_PassengerBody(Value(), {v_G, ([&]() -> Value { Value o_ = NewObject(); Assign(o_, v_O); Set(o_, K_Front, MakeObject({{K_Style, S_85}, {K_Reach, CallMethod(v_S, K_Range, {Value(0.8), Value(1.15)})}, {K_Rake, (Truthy(v_Streamlined) ? Value(CallMethod(v_S, K_Range, {Value(0.18), Value(0.42)})) : Value(Value(0.06)))}, {K_Chin, Value(0.08)}})); Set(o_, K_Rear, MakeObject({{K_Style, S_85}, {K_Reach, CallMethod(v_S, K_Range, {Value(0.7), Value(1.0)})}, {K_Rake, Value(0.1)}})); Set(o_, K_CabFront, Value(true)); Set(o_, K_CabRear, Value(true)); Set(o_, K_Windshield, MakeObject({{K_Low, Sub(Get(v_G, K_WindowLow), Value(0.05))}, {K_High, Add(Get(v_G, K_WindowHigh), Value(0.06))}, {K_Split, (Truthy(v_Streamlined) ? Value(Value(2.0)) : Value(Value(3.0)))}, {K_Margin, Value(0.22)}, {K_Taper, Value(0.0)}})); Set(o_, K_WireContact, Value(!Truthy(v_Pole))); Set(o_, K_Lettering, MakeArray(SpreadList({{MakeObject({{K_Category, S_67}, {K_X, Mul(Neg(v_Length), Value(0.2))}, {K_Y, Sub(Get(v_G, K_WindowLow), Value(0.36))}, {K_Height, Value(0.24)}, {K_Side, Value(0.0)}}), false}, {MakeObject({{K_Category, S_74}, {K_X, Mul(v_Length, Value(0.18))}, {K_Y, Sub(Get(v_G, K_WindowLow), Value(0.36))}, {K_Height, Value(0.34)}, {K_Side, Value(0.0)}}), false}, {Call(g_SideLettering, Value(), {Value(0.0), Sub(Get(v_G, K_CantrailY), Value(0.09)), Value(0.11)}), true}}))); Set(o_, K_Extra, MakeFn([=](const Value& This, Args A_) mutable -> Value {
Value v_A = A_[0];
if (Truthy(v_Pole)) {
F_ConstructTrolleyPole(Value(), {v_A, Neg(Value(0.6)), Sub(Get(v_G, K_RoofY), Value(0.02)), Get(v_G, K_WireY), Value(1.0)});
} else {
F_ConstructPantograph(Value(), {v_A, Value(0.4), Get(v_G, K_RoofY), Get(v_G, K_WireY), S_90, Value(true), Get(g_Finishes, K_SignalRed)});
}
F_TorpedoVents(Value(), {v_A, Mul(Neg(v_Length), Value(0.36)), Mul(v_Length, Value(0.36)), Sub(Get(v_G, K_RoofY), Value(0.09)), Value(0.42), Value(1.9), Get(g_Finishes, K_RoofEquipment)});
return Value();
})); return o_; }())});
return Value();
})}, {K_ArticulatedTramSection, MakeFn([=](const Value& This, Args A_) mutable -> Value {
Value v_D = A_[0];
Value v_Index = A_[1];
Value v_Total = A_[2];
Value v_G = Get(v_D, K_Genes);
Value v_S = CallMethod(Get(v_D, K_Stream), K_Branch, {S_183});
Value v_Lead = Value(SEq(v_Index, Value(0.0)));
Value v_Tail = Value(SEq(v_Index, Sub(v_Total, Value(1.0))));
Value v_LowFloor = Value(SEq(Get(v_G, K_Era), S_30));
Value v_End = CallMethod(v_S, K_Range, {(Truthy(v_LowFloor) ? Value(Value(7.2)) : Value(Value(9.2))), (Truthy(v_LowFloor) ? Value(Value(8.6)) : Value(Value(10.4)))});
Value v_Suspended = ([&]() -> Value { Value l_ = v_LowFloor; if (!Truthy(l_)) return l_; return Value(SEq(Mod(v_Index, Value(2.0)), Value(1.0))); }());
Value v_Middle = (Truthy(v_LowFloor) ? Value((Truthy(v_Suspended) ? Value(CallMethod(v_S, K_Range, {Value(6.6), Value(7.6)})) : Value(CallMethod(v_S, K_Range, {Value(3.5), Value(4.1)})))) : Value(CallMethod(v_S, K_Range, {Value(6.0), Value(7.4)})));
Value v_Length = ((Truthy(v_Lead) || Truthy(v_Tail)) ? Value(v_End) : Value(v_Middle));
Value v_Doors = (Truthy(v_Lead) ? Value(MakeArray({MakeObject({{K_X, Mul(v_Length, Value(0.08))}, {K_Width, Value(1.3)}})})) : Value((Truthy(v_Tail) ? Value(MakeArray({MakeObject({{K_X, Mul(Neg(v_Length), Value(0.08))}, {K_Width, Value(1.3)}})})) : Value((Gt(v_Length, Value(5.5)) ? Value(MakeArray({MakeObject({{K_X, Value(0.0)}, {K_Width, Value(1.3)}})})) : Value(MakeArray(Args())))))));
Value v_O = F_StandardOptions(Value(), {v_D, ((Truthy(v_Lead) || Truthy(v_Tail)) ? Value(S_184) : Value((Truthy(v_Suspended) ? Value(S_185) : Value(S_186)))), v_Length, v_Doors, Value(2.0)});
Value v_Joint = Add(Div(v_Length, Value(2.0)), Value(0.34));
Value v_BogieX = (Truthy(v_Lead) ? Value(MakeArray({(Truthy(v_LowFloor) ? Value(Mul(Neg(v_Length), Value(0.26))) : Value(Mul(v_Length, Value(0.14))))})) : Value((Truthy(v_Tail) ? Value(MakeArray({(Truthy(v_LowFloor) ? Value(Mul(v_Length, Value(0.26))) : Value(Mul(Neg(v_Length), Value(0.14))))})) : Value((Truthy(v_Suspended) ? Value(MakeArray(Args())) : Value(MakeArray({Value(0.0)})))))));
Value v_Powered = Value(SEq(P2{v_Index, Math_floor({Div(v_Total, Value(2.0))})}));
return F_PassengerBody(Value(), {v_G, ([&]() -> Value { Value o_ = NewObject(); Assign(o_, v_O); Set(o_, K_Front, (Truthy(v_Lead) ? Value(Get(v_D, K_Nose)) : Value(Call(g_Wall, Value(), {Value(0.08)})))); Set(o_, K_Rear, (Truthy(v_Tail) ? Value(Get(v_D, K_Nose)) : Value(Call(g_Wall, Value(), {Value(0.08)})))); Set(o_, K_CabFront, v_Lead); Set(o_, K_CabRear, v_Tail); Set(o_, K_OpenFront, Value(!Truthy(v_Lead))); Set(o_, K_OpenRear, Value(!Truthy(v_Tail))); Set(o_, K_BogieX, v_BogieX); Set(o_, K_AnchorX, MakeArray({(Truthy(v_Lead) ? Value(Mul(v_Length, Value(0.3))) : Value(v_Joint)), (Truthy(v_Tail) ? Value(Mul(Neg(v_Length), Value(0.3))) : Value(Neg(v_Joint)))})); Set(o_, K_Couplings, MakeObject({{K_Front, (Truthy(v_Lead) ? Value(S_187) : Value(S_188))}, {K_Rear, (Truthy(v_Tail) ? Value(S_187) : Value(S_188))}})); Set(o_, K_Gangway, S_169); Set(o_, K_WireContact, v_Powered); Set(o_, K_Windshield, MakeObject({{K_Low, (Truthy(v_LowFloor) ? Value(Value(1.05)) : Value(Sub(Get(v_G, K_WindowLow), Value(0.06))))}, {K_High, (Truthy(v_LowFloor) ? Value(Value(2.5)) : Value(Add(Get(v_G, K_WindowHigh), Value(0.05))))}, {K_Split, (Truthy(v_LowFloor) ? Value(Value(1.0)) : Value(Get(v_D, K_Split)))}, {K_Margin, Value(0.17)}, {K_Taper, (Truthy(v_LowFloor) ? Value(Value(0.1)) : Value(Value(0.0)))}})); Set(o_, K_Lettering, ((Truthy(v_Lead) || Truthy(v_Tail)) ? Value(MakeArray(SpreadList({{MakeObject({{K_Category, S_67}, {K_X, Mul(Mul(((Truthy(v_Lead) ? Value(Value(1.0)) : Value(Neg(Value(1.0))))), v_Length), Value(0.3))}, {K_Y, Add(Get(v_G, K_SillY), Value(0.36))}, {K_Height, Value(0.2)}, {K_Side, Value(0.0)}}), false}, {Call(g_SideLettering, Value(), {Mul(Mul(((Truthy(v_Lead) ? Value(Neg(Value(1.0))) : Value(Value(1.0)))), v_Length), Value(0.14)), Sub(Get(v_G, K_CantrailY), Value(0.02)), Value(0.16)}), true}}))) : Value(MakeArray({MakeObject({{K_Category, S_74}, {K_X, Value(0.0)}, {K_Y, Add(Get(v_G, K_SillY), Value(0.42))}, {K_Height, Value(0.36)}, {K_Side, Value(0.0)}})})))); Set(o_, K_Extra, MakeFn([=](const Value& This, Args A_) mutable -> Value {
Value v_A = A_[0];
if (Truthy(v_Powered)) {
F_ConstructPantograph(Value(), {v_A, Math_min({Value(0.2), Mul(v_Length, Value(0.05))}), Get(v_G, K_RoofY), Get(v_G, K_WireY), (Truthy(v_LowFloor) ? Value(S_31) : Value(S_90)), Value(true), (Truthy(v_LowFloor) ? Value(Get(g_Finishes, K_TruckPaint)) : Value(Get(g_Finishes, K_SignalRed)))});
} else {
F_RoofUnit(Value(), {v_A, Value(0.0), Get(v_G, K_RoofY), Math_min({Value(3.2), Mul(v_Length, Value(0.62))}), Mul(Get(v_G, K_Width), Value(0.62)), (Truthy(v_LowFloor) ? Value(Value(0.36)) : Value(Value(0.18))), Get(g_Finishes, K_RoofEquipment), (Truthy(v_LowFloor) ? Value(Value(2.0)) : Value(Value(0.0)))});
}
if ((Truthy(v_Lead) || Truthy(v_Tail))) {
{
Set(v_A, K_Finish, Get(g_Finishes, K_DisplayAmber));
CallMethod(v_A, K_Box, {Mul(((Truthy(v_Lead) ? Value(Value(1.0)) : Value(Neg(Value(1.0))))), (Add(Sub(Div(v_Length, Value(2.0)), Get(Get(v_D, K_Nose), K_Reach)), Value(0.1)))), Sub(Get(v_G, K_CantrailY), Value(0.05)), Value(0.0), Value(0.03), Value(0.17), Value(1.0), Value(0.0)});
Set(v_A, K_Finish, Get(g_Finishes, K_BlackEnamel));
{
Value t364_ = Iter(MakeArray({Neg(Value(1.0)), Value(1.0)}));
for (size_t t365_ = 0u; t365_ < Length(t364_); ++t365_) {
Value v_Side = ElementAt(t364_, t365_);
{
Value v_Mx = Mul(((Truthy(v_Lead) ? Value(Value(1.0)) : Value(Neg(Value(1.0))))), (Sub(Sub(Div(v_Length, Value(2.0)), Get(Get(v_D, K_Nose), K_Reach)), Value(0.05))));
CallMethod(v_A, K_Cylinder, {MakeArray({v_Mx, Get(v_G, K_WindowHigh), Mul(v_Side, (Sub(Div(Get(v_G, K_Width), Value(2.0)), Value(0.02))))}), MakeArray({Add(v_Mx, ((Truthy(v_Lead) ? Value(Value(0.24)) : Value(Neg(Value(0.24)))))), Add(Get(v_G, K_WindowHigh), Value(0.02)), Mul(v_Side, (Add(Div(Get(v_G, K_Width), Value(2.0)), Value(0.17))))}), Value(0.012), Value(7.0)});
CallMethod(v_A, K_Box, {Add(v_Mx, ((Truthy(v_Lead) ? Value(Value(0.25)) : Value(Neg(Value(0.25)))))), Sub(Get(v_G, K_WindowHigh), Value(0.13)), Mul(v_Side, (Add(Div(Get(v_G, K_Width), Value(2.0)), Value(0.18)))), Value(0.06), Value(0.32), Value(0.17), Value(0.025)});
}
}
}
}
}
if ((Truthy(Get(v_BogieX, K_length)) && Truthy(v_LowFloor))) {
{
Value t366_ = Iter(MakeArray({Neg(Value(1.0)), Value(1.0)}));
for (size_t t367_ = 0u; t367_ < Length(t366_); ++t367_) {
Value v_Side = ElementAt(t366_, t367_);
{
Value t368_ = Iter(MakeArray({Neg(Value(1.0)), Value(1.0)}));
for (size_t t369_ = 0u; t369_ < Length(t368_); ++t369_) {
Value v_Lead2 = ElementAt(t368_, t369_);
{
Set(v_A, K_Finish, Get(g_Finishes, K_TruckPaint));
CallMethod(v_A, K_Box, {Add(GetIndex(v_BogieX, Value(0.0)), Mul(v_Lead2, Value(0.72))), Add(Get(v_G, K_SillY), Value(0.02)), Mul(v_Side, (Sub(Div(Get(v_G, K_Width), Value(2.0)), Value(0.06)))), Value(0.06), Value(0.14), Value(0.05), Value(0.01)});
}
}
}
}
}
}
return Value();
})); return o_; }())});
return Value();
})}, {K_RailcarUnit, MakeFn([=](const Value& This, Args A_) mutable -> Value {
Value v_D = A_[0];
Value v_Index = A_[1];
Value v_Total = A_[2];
Value v_G = Get(v_D, K_Genes);
Value v_S = CallMethod(Get(v_D, K_Stream), K_Branch, {S_189});
Value v_Length = CallMethod(v_S, K_Range, {Value(18.4), Value(22.8)});
Value v_Lead = Value(SEq(v_Index, Value(0.0)));
Value v_Tail = Value(SEq(v_Index, Sub(v_Total, Value(1.0))));
Value v_O = F_StandardOptions(Value(), {v_D, S_190, v_Length, MakeArray({MakeObject({{K_X, Mul(v_Length, Value(0.34))}, {K_Width, Value(0.86)}}), MakeObject({{K_X, Mul(Neg(v_Length), Value(0.34))}, {K_Width, Value(0.86)}})}), Value(3.2)});
return F_PassengerBody(Value(), {v_G, ([&]() -> Value { Value o_ = NewObject(); Assign(o_, v_O); Set(o_, K_Front, MakeObject({{K_Style, S_85}, {K_Reach, CallMethod(v_S, K_Range, {Value(0.55), Value(0.95)})}, {K_Rake, CallMethod(v_S, K_Range, {Value(0.05), Value(0.3)})}})); Set(o_, K_Rear, MakeObject({{K_Style, S_85}, {K_Reach, Value(0.7)}, {K_Rake, Value(0.12)}})); Set(o_, K_CabFront, Value(true)); Set(o_, K_CabRear, Value(true)); Set(o_, K_Gangway, S_66); Set(o_, K_Windshield, ([&]() -> Value { Value o_ = NewObject(); Assign(o_, Get(v_O, K_Windshield)); Set(o_, K_Split, Get(v_D, K_Split)); Set(o_, K_Margin, Value(0.24)); return o_; }())); Set(o_, K_Couplings, MakeObject({{K_Front, Get(v_D, K_Coupling)}, {K_Rear, Get(v_D, K_Coupling)}})); Set(o_, K_Lettering, MakeArray(SpreadList({{Get(v_O, K_Lettering), true}, {Call(g_SideLettering, Value(), {Value(0.0), Sub(Get(v_G, K_WindowLow), Value(0.42)), Value(0.22)}), true}}))); Set(o_, K_Extra, MakeFn([=](const Value& This, Args A_) mutable -> Value {
Value v_A = A_[0];
Set(v_A, K_Finish, Get(g_Finishes, K_DarkSteel));
{
Value t370_ = Iter(MakeArray({Neg(Value(1.6)), Value(1.6)}));
for (size_t t371_ = 0u; t371_ < Length(t370_); ++t371_) {
Value v_X = ElementAt(t370_, t371_);
{
CallMethod(v_A, K_Cylinder, {MakeArray({v_X, Sub(Get(v_G, K_RoofY), Value(0.1)), Value(0.36)}), MakeArray({v_X, Add(Get(v_G, K_RoofY), Value(0.3)), Value(0.36)}), Value(0.075), Value(16.0)});
F_FanGrille(Value(), {v_A, Mul(v_X, Value(1.9)), Add(Get(v_G, K_RoofY), Value(0.02)), Neg(Value(0.1)), Value(0.34)});
}
}
}
F_RoofUnit(Value(), {v_A, Value(0.0), Sub(Get(v_G, K_RoofY), Value(0.02)), Value(2.2), Value(1.3), Value(0.2), Get(g_Finishes, K_RoofEquipment), Value(0.0)});
Value();
Value();
return Value();
})); return o_; }())});
return Value();
})}});
g_NoseChoices = MakeObject({{K_HighSpeed, MakeArray({S_191, S_192})}, {K_Regional, MakeArray({S_84, S_85, S_191})}, {K_Metro, MakeArray({S_84, S_60, S_85})}, {K_LowFloor, MakeArray({S_84, S_85})}});
g_Regional = MakeFn([=](const Value& Self_, Args A_) mutable -> Value {
Value v_S = A_[0];
return F_Design(Value(), {v_S, F_ModernGenes(Value(), {CallMethod(v_S, K_Branch, {S_195}), S_156}), S_196, S_65, S_169, Get(g_NoseChoices, K_Regional)});
return Value();
});
g_Bilevel = MakeFn([=](const Value& Self_, Args A_) mutable -> Value {
Value v_S = A_[0];
return F_Design(Value(), {v_S, F_ModernGenes(Value(), {CallMethod(v_S, K_Branch, {S_195}), S_155}), S_196, S_65, S_169, MakeArray({S_84, S_85})});
return Value();
});
g_HighSpeed = MakeFn([=](const Value& Self_, Args A_) mutable -> Value {
Value v_S = A_[0];
return F_Design(Value(), {v_S, F_ModernGenes(Value(), {CallMethod(v_S, K_Branch, {S_195}), S_154}), S_196, S_65, S_169, Get(g_NoseChoices, K_HighSpeed)});
return Value();
});
g_Express = MakeFn([=](const Value& Self_, Args A_) mutable -> Value {
Value v_S = A_[0];
return F_Design(Value(), {v_S, F_PostWarGenes(Value(), {CallMethod(v_S, K_Branch, {S_195}), Value(false)}), S_197, S_57, S_82});
return Value();
});
g_Streamliner = MakeFn([=](const Value& Self_, Args A_) mutable -> Value {
Value v_S = A_[0];
return F_Design(Value(), {v_S, F_PostWarGenes(Value(), {CallMethod(v_S, K_Branch, {S_195}), Value(true)}), S_54, S_56, S_82});
return Value();
});
g_Heavyweight = MakeFn([=](const Value& Self_, Args A_) mutable -> Value {
Value v_S = A_[0];
return F_Design(Value(), {v_S, F_PreWarGenes(Value(), {CallMethod(v_S, K_Branch, {S_195})}), (Truthy(CallMethod(MethodCall{CallMethod(v_S, K_Branch, {S_198}), K_Chance, {Value(0.6)}})) ? Value(S_199) : Value(S_54)), (Truthy(CallMethod(MethodCall{CallMethod(v_S, K_Branch, {S_200}), K_Chance, {Value(0.5)}})) ? Value(S_56) : Value(S_57)), S_82});
return Value();
});
g_Freight = MakeFn([=](const Value& Self_, Args A_) mutable -> Value {
Value v_S = A_[0];
Value v_Modern = CallMethod(MethodCall{CallMethod(v_S, K_Branch, {S_201}), K_Chance, {Value(0.6)}});
return MakeObject({{K_Modern, v_Modern}, {K_Bogie, (Truthy(v_Modern) ? Value(CallMethod(MethodCall{CallMethod(v_S, K_Branch, {S_203}), K_Choose, {MakeArray({S_202, S_55})}})) : Value(S_53))}, {K_Coupling, S_56}});
return Value();
});
g_Wagon = MakeFn([=](const Value& Self_, Args A_) mutable -> Value {
Value v_Name = A_[0];
Value v_Label = A_[1];
return (MakeObject({{K_Label, v_Label}, {K_Construct, MakeFn([=](const Value& Self_, Args A_) mutable -> Value {
Value v_S = A_[0];
Value v_Index = A_[1];
return ([&]() -> Value { Value o_ = g_Wagons; Value f_ = GetIndex(o_, v_Name); return Call(f_, o_, {Call(g_Freight, Value(), {v_S}), CallMethod(v_S, K_Branch, {Concat({S_204, v_Name, S_46, v_Index, S_46})})}); }());
return Value();
})}}));
return Value();
});
g_CarTypes = MakeObject({{K_HeritageTram, MakeObject({{K_Label, S_205}, {K_Construct, MakeFn([=](const Value& Self_, Args A_) mutable -> Value {
Value v_S = A_[0];
return CallMethod(g_PassengerCars, K_HeritageTram, {F_Design(Value(), {v_S, F_TramGenes(Value(), {CallMethod(v_S, K_Branch, {S_195}), S_157}), S_206, S_187, S_66})});
return Value();
})}})}, {K_InterwarTram, MakeObject({{K_Label, S_207}, {K_Construct, MakeFn([=](const Value& Self_, Args A_) mutable -> Value {
Value v_S = A_[0];
return CallMethod(g_PassengerCars, K_BogieTram, {F_Design(Value(), {v_S, F_TramGenes(Value(), {CallMethod(v_S, K_Branch, {S_195}), S_158}), S_29, S_187, S_66})});
return Value();
})}})}, {K_StreamlinedTram, MakeObject({{K_Label, S_181}, {K_Construct, MakeFn([=](const Value& Self_, Args A_) mutable -> Value {
Value v_S = A_[0];
return CallMethod(g_PassengerCars, K_BogieTram, {F_Design(Value(), {v_S, F_TramGenes(Value(), {CallMethod(v_S, K_Branch, {S_195}), S_208}), S_29, S_187, S_66})});
return Value();
})}})}, {K_ArticulatedTram, MakeObject({{K_Label, S_209}, {K_Construct, MakeFn([=](const Value& Self_, Args A_) mutable -> Value {
Value v_S = A_[0];
Value v_I = A_[1];
Value v_T = A_[2];
return CallMethod(g_PassengerCars, K_ArticulatedTramSection, {F_Design(Value(), {v_S, F_TramGenes(Value(), {CallMethod(v_S, K_Branch, {S_195}), S_210}), S_29, S_188, S_169}), v_I, v_T});
return Value();
})}})}, {K_LowFloorTram, MakeObject({{K_Label, S_211}, {K_Construct, MakeFn([=](const Value& Self_, Args A_) mutable -> Value {
Value v_S = A_[0];
Value v_I = A_[1];
Value v_T = A_[2];
return CallMethod(g_PassengerCars, K_ArticulatedTramSection, {F_Design(Value(), {v_S, F_TramGenes(Value(), {CallMethod(v_S, K_Branch, {S_195}), S_159}), S_29, S_188, S_169, Get(g_NoseChoices, K_LowFloor)}), v_I, v_T});
return Value();
})}})}, {K_RegionalCab, MakeObject({{K_Label, S_212}, {K_Construct, MakeFn([=](const Value& Self_, Args A_) mutable -> Value {
Value v_S = A_[0];
Value v_I = A_[1];
Value v_T = A_[2];
return CallMethod(g_PassengerCars, K_UnitCab, {Call(g_Regional, Value(), {v_S}), v_I, ([&]() -> Value { Value l_ = Value(Gt(v_I, Value(0.0))); if (!Truthy(l_)) return l_; return Value(SEq(v_I, Sub(v_T, Value(1.0)))); }())});
return Value();
})}})}, {K_RegionalTrailer, MakeObject({{K_Label, S_213}, {K_Construct, MakeFn([=](const Value& Self_, Args A_) mutable -> Value {
Value v_S = A_[0];
Value v_I = A_[1];
return CallMethod(g_PassengerCars, K_UnitTrailer, {Call(g_Regional, Value(), {v_S}), v_I});
return Value();
})}})}, {K_BilevelCab, MakeObject({{K_Label, S_214}, {K_Construct, MakeFn([=](const Value& Self_, Args A_) mutable -> Value {
Value v_S = A_[0];
Value v_I = A_[1];
Value v_T = A_[2];
return CallMethod(g_PassengerCars, K_UnitCab, {Call(g_Bilevel, Value(), {v_S}), v_I, ([&]() -> Value { Value l_ = Value(Gt(v_I, Value(0.0))); if (!Truthy(l_)) return l_; return Value(SEq(v_I, Sub(v_T, Value(1.0)))); }())});
return Value();
})}})}, {K_BilevelTrailer, MakeObject({{K_Label, S_215}, {K_Construct, MakeFn([=](const Value& Self_, Args A_) mutable -> Value {
Value v_S = A_[0];
Value v_I = A_[1];
return CallMethod(g_PassengerCars, K_UnitTrailer, {Call(g_Bilevel, Value(), {v_S}), v_I});
return Value();
})}})}, {K_MetroCar, MakeObject({{K_Label, S_176}, {K_Construct, MakeFn([=](const Value& Self_, Args A_) mutable -> Value {
Value v_S = A_[0];
Value v_I = A_[1];
Value v_T = A_[2];
return CallMethod(g_PassengerCars, K_MetroCar, {F_Design(Value(), {v_S, F_ModernGenes(Value(), {CallMethod(v_S, K_Branch, {S_195}), S_137}), (Truthy(CallMethod(MethodCall{CallMethod(v_S, K_Branch, {S_198}), K_Chance, {Value(0.5)}})) ? Value(S_28) : Value(S_196)), S_65, (Truthy(CallMethod(MethodCall{CallMethod(v_S, K_Branch, {S_216}), K_Chance, {Value(0.6)}})) ? Value(S_169) : Value(S_82)), Get(g_NoseChoices, K_Metro)}), v_I, v_T});
return Value();
})}})}, {K_HighSpeedPower, MakeObject({{K_Label, S_177}, {K_Construct, MakeFn([=](const Value& Self_, Args A_) mutable -> Value {
Value v_S = A_[0];
Value v_I = A_[1];
Value v_T = A_[2];
return CallMethod(g_PassengerCars, K_HighSpeedPower, {Call(g_HighSpeed, Value(), {v_S}), v_I, ([&]() -> Value { Value l_ = Value(Gt(v_I, Value(0.0))); if (!Truthy(l_)) return l_; return Value(SEq(v_I, Sub(v_T, Value(1.0)))); }())});
return Value();
})}})}, {K_HighSpeedTrailer, MakeObject({{K_Label, S_178}, {K_Construct, MakeFn([=](const Value& Self_, Args A_) mutable -> Value {
Value v_S = A_[0];
Value v_I = A_[1];
return CallMethod(g_PassengerCars, K_HighSpeedTrailer, {Call(g_HighSpeed, Value(), {v_S}), v_I});
return Value();
})}})}, {K_Railcar, MakeObject({{K_Label, S_190}, {K_Construct, MakeFn([=](const Value& Self_, Args A_) mutable -> Value {
Value v_S = A_[0];
Value v_I = A_[1];
Value v_T = A_[2];
return CallMethod(g_PassengerCars, K_RailcarUnit, {F_Design(Value(), {v_S, F_PostWarGenes(Value(), {CallMethod(v_S, K_Branch, {S_195}), CallMethod(MethodCall{CallMethod(v_S, K_Branch, {S_217}), K_Chance, {Value(0.35)}})}), S_197, (Truthy(CallMethod(MethodCall{CallMethod(v_S, K_Branch, {S_128}), K_Chance, {Value(0.5)}})) ? Value(S_57) : Value(S_56)), S_66}), v_I, v_T});
return Value();
})}})}, {K_ExpressCoach, MakeObject({{K_Label, S_218}, {K_Construct, MakeFn([=](const Value& Self_, Args A_) mutable -> Value {
Value v_S = A_[0];
Value v_I = A_[1];
return CallMethod(g_PassengerCars, K_ExpressCoach, {Call(g_Express, Value(), {v_S}), v_I});
return Value();
})}})}, {K_StreamlinedCoach, MakeObject({{K_Label, S_219}, {K_Construct, MakeFn([=](const Value& Self_, Args A_) mutable -> Value {
Value v_S = A_[0];
Value v_I = A_[1];
return CallMethod(g_PassengerCars, K_StreamlinedCoach, {Call(g_Streamliner, Value(), {v_S}), v_I});
return Value();
})}})}, {K_ObservationCar, MakeObject({{K_Label, S_220}, {K_Construct, MakeFn([=](const Value& Self_, Args A_) mutable -> Value {
Value v_S = A_[0];
return CallMethod(g_PassengerCars, K_ObservationCar, {Call(g_Streamliner, Value(), {v_S})});
return Value();
})}})}, {K_HeavyweightCoach, MakeObject({{K_Label, S_221}, {K_Construct, MakeFn([=](const Value& Self_, Args A_) mutable -> Value {
Value v_S = A_[0];
Value v_I = A_[1];
return CallMethod(g_PassengerCars, K_HeavyweightCoach, {Call(g_Heavyweight, Value(), {v_S}), v_I});
return Value();
})}})}, {K_SteamLocomotive, MakeObject({{K_Label, S_222}, {K_Construct, MakeFn([=](const Value& Self_, Args A_) mutable -> Value {
Value v_S = A_[0];
return F_SteamLocomotive(Value(), {([&]() -> Value { Value o_ = NewObject(); Assign(o_, F_ResolveSteamDesign(Value(), {CallMethod(v_S, K_Branch, {S_223}), CallMethod(MethodCall{CallMethod(v_S, K_Branch, {S_224}), K_Chance, {Value(0.5)}})})); Assign(o_, F_SteamCoupling(Value(), {v_S})); return o_; }())});
return Value();
})}})}, {K_SteamTender, MakeObject({{K_Label, S_225}, {K_Construct, MakeFn([=](const Value& Self_, Args A_) mutable -> Value {
Value v_S = A_[0];
return F_SteamTender(Value(), {([&]() -> Value { Value o_ = NewObject(); Assign(o_, F_ResolveSteamDesign(Value(), {CallMethod(v_S, K_Branch, {S_223}), CallMethod(MethodCall{CallMethod(v_S, K_Branch, {S_224}), K_Chance, {Value(0.5)}})})); Assign(o_, F_SteamCoupling(Value(), {v_S})); return o_; }()), CallMethod(MethodCall{CallMethod(v_S, K_Branch, {S_226}), K_Chance, {Value(0.5)}})});
return Value();
})}})}, {K_CabUnitDiesel, MakeObject({{K_Label, S_80}, {K_Construct, MakeFn([=](const Value& Self_, Args A_) mutable -> Value {
Value v_S = A_[0];
return F_CabUnitDiesel(Value(), {Call(g_Streamliner, Value(), {v_S}), Value(false)});
return Value();
})}})}, {K_BoosterDiesel, MakeObject({{K_Label, S_227}, {K_Construct, MakeFn([=](const Value& Self_, Args A_) mutable -> Value {
Value v_S = A_[0];
return F_CabUnitDiesel(Value(), {Call(g_Streamliner, Value(), {v_S}), Value(true)});
return Value();
})}})}, {K_HoodDiesel, MakeObject({{K_Label, S_83}, {K_Construct, MakeFn([=](const Value& Self_, Args A_) mutable -> Value {
Value v_S = A_[0];
return F_HoodDiesel(Value(), {Call(g_Freight, Value(), {v_S}), CallMethod(v_S, K_Branch, {S_228})});
return Value();
})}})}, {K_PostWarElectric, MakeObject({{K_Label, S_229}, {K_Construct, MakeFn([=](const Value& Self_, Args A_) mutable -> Value {
Value v_S = A_[0];
return F_ElectricLocomotive(Value(), {Call(g_Express, Value(), {v_S}), CallMethod(v_S, K_Branch, {S_230})});
return Value();
})}})}, {K_ModernElectric, MakeObject({{K_Label, S_231}, {K_Construct, MakeFn([=](const Value& Self_, Args A_) mutable -> Value {
Value v_S = A_[0];
return F_ElectricLocomotive(Value(), {([&]() -> Value { Value o_ = NewObject(); Assign(o_, Call(g_Regional, Value(), {v_S})); Set(o_, K_Coupling, S_56); return o_; }()), CallMethod(v_S, K_Branch, {S_230})});
return Value();
})}})}, {K_BoxcabElectric, MakeObject({{K_Label, S_232}, {K_Construct, MakeFn([=](const Value& Self_, Args A_) mutable -> Value {
Value v_S = A_[0];
return F_ElectricLocomotive(Value(), {Call(g_Heavyweight, Value(), {v_S}), CallMethod(v_S, K_Branch, {S_230})});
return Value();
})}})}, {K_StainlessElectric, MakeObject({{K_Label, S_233}, {K_Construct, MakeFn([=](const Value& Self_, Args A_) mutable -> Value {
Value v_S = A_[0];
return F_ElectricLocomotive(Value(), {Call(g_Streamliner, Value(), {v_S}), CallMethod(v_S, K_Branch, {S_230})});
return Value();
})}})}, {K_Boxcar, Call(g_Wagon, Value(), {S_73, S_73})}, {K_TankCar, Call(g_Wagon, Value(), {S_234, S_76})}, {K_OpenHopper, Call(g_Wagon, Value(), {S_235, S_77})}, {K_ContainerFlat, Call(g_Wagon, Value(), {S_236, S_78})}});
g_Repeat = MakeFn([=](const Value& Self_, Args A_) mutable -> Value {
Value v_Name = A_[0];
Value v_Count = A_[1];
return Array_from({MakeObject({{K_length, v_Count}}), MakeFn([=](const Value& Self_, Args A_) mutable -> Value {
return v_Name;
return Value();
})});
return Value();
});
g_MixedFreight = MakeFn([=](const Value& Self_, Args A_) mutable -> Value {
Value v_S = A_[0];
Value v_Low = A_[1];
Value v_High = A_[2];
Value v_Offered = A_[3];
return Array_from({MakeObject({{K_length, CallMethod(v_S, K_Integer, {v_Low, v_High})}}), MakeFn([=](const Value& Self_, Args A_) mutable -> Value {
return CallMethod(v_S, K_Choose, {v_Offered});
return Value();
})});
return Value();
});
g_Consists = MakeObject({{K_HeritageTram, MakeObject({{K_Label, S_205}, {K_Period, S_237}, {K_Era, S_32}, {K_Tram, Value(true)}, {K_Bare, Value(false)}, {K_Speed, Value(7.0)}, {K_Cars, MakeFn([=](const Value& Self_, Args A_) mutable -> Value {
Value v_S = A_[0];
return Call(g_Repeat, Value(), {S_238, CallMethod(v_S, K_Integer, {Value(1.0), Value(2.0)})});
return Value();
})}})}, {K_InterwarTram, MakeObject({{K_Label, S_182}, {K_Period, S_239}, {K_Era, S_32}, {K_Tram, Value(true)}, {K_Bare, Value(false)}, {K_Speed, Value(9.0)}, {K_Cars, MakeFn([=](const Value& Self_, Args A_) mutable -> Value {
Value v_S = A_[0];
return Call(g_Repeat, Value(), {S_240, CallMethod(v_S, K_Integer, {Value(1.0), Value(2.0)})});
return Value();
})}})}, {K_StreamlinedTram, MakeObject({{K_Label, S_181}, {K_Period, S_241}, {K_Era, S_33}, {K_Tram, Value(true)}, {K_Bare, Value(false)}, {K_Speed, Value(11.0)}, {K_Cars, MakeFn([=](const Value& Self_, Args A_) mutable -> Value {
Value v_S = A_[0];
return Call(g_Repeat, Value(), {S_242, CallMethod(v_S, K_Integer, {Value(1.0), Value(2.0)})});
return Value();
})}})}, {K_ArticulatedTram, MakeObject({{K_Label, S_209}, {K_Period, S_243}, {K_Era, S_33}, {K_Tram, Value(true)}, {K_Bare, Value(false)}, {K_Speed, Value(12.0)}, {K_Cars, MakeFn([=](const Value& Self_, Args A_) mutable -> Value {
Value v_S = A_[0];
return Call(g_Repeat, Value(), {S_183, CallMethod(v_S, K_Integer, {Value(2.0), Value(3.0)})});
return Value();
})}})}, {K_LowFloorTram, MakeObject({{K_Label, S_211}, {K_Period, S_244}, {K_Era, S_30}, {K_Tram, Value(true)}, {K_Bare, Value(false)}, {K_Speed, Value(13.0)}, {K_Cars, MakeFn([=](const Value& Self_, Args A_) mutable -> Value {
Value v_S = A_[0];
return Call(g_Repeat, Value(), {S_245, CallMethod(v_S, K_Choose, {MakeArray({Value(3.0), Value(5.0), Value(5.0), Value(7.0)})})});
return Value();
})}})}, {K_MetroUnit, MakeObject({{K_Label, S_246}, {K_Period, S_247}, {K_Era, S_30}, {K_Tram, Value(true)}, {K_Bare, Value(false)}, {K_Speed, Value(17.0)}, {K_Cars, MakeFn([=](const Value& Self_, Args A_) mutable -> Value {
Value v_S = A_[0];
return Call(g_Repeat, Value(), {S_248, CallMethod(v_S, K_Integer, {Value(3.0), Value(6.0)})});
return Value();
})}})}, {K_RegionalUnit, MakeObject({{K_Label, S_249}, {K_Period, S_250}, {K_Era, S_30}, {K_Tram, Value(false)}, {K_Bare, Value(false)}, {K_Speed, Value(27.0)}, {K_Cars, MakeFn([=](const Value& Self_, Args A_) mutable -> Value {
Value v_S = A_[0];
return MakeArray(SpreadList({{S_251, false}, {Call(g_Repeat, Value(), {S_252, CallMethod(v_S, K_Integer, {Value(1.0), Value(3.0)})}), true}, {S_251, false}}));
return Value();
})}})}, {K_BilevelUnit, MakeObject({{K_Label, S_253}, {K_Period, S_247}, {K_Era, S_30}, {K_Tram, Value(false)}, {K_Bare, Value(false)}, {K_Speed, Value(26.0)}, {K_Cars, MakeFn([=](const Value& Self_, Args A_) mutable -> Value {
Value v_S = A_[0];
return MakeArray(SpreadList({{S_254, false}, {Call(g_Repeat, Value(), {S_255, CallMethod(v_S, K_Integer, {Value(1.0), Value(3.0)})}), true}, {S_254, false}}));
return Value();
})}})}, {K_HighSpeedSet, MakeObject({{K_Label, S_256}, {K_Period, S_257}, {K_Era, S_30}, {K_Tram, Value(false)}, {K_Bare, Value(false)}, {K_Speed, Value(44.0)}, {K_Cars, MakeFn([=](const Value& Self_, Args A_) mutable -> Value {
Value v_S = A_[0];
return MakeArray(SpreadList({{S_258, false}, {Call(g_Repeat, Value(), {S_259, CallMethod(v_S, K_Integer, {Value(3.0), Value(6.0)})}), true}, {S_258, false}}));
return Value();
})}})}, {K_ModernFreight, MakeObject({{K_Label, S_260}, {K_Period, S_257}, {K_Era, S_30}, {K_Tram, Value(false)}, {K_Bare, Value(false)}, {K_Speed, Value(21.0)}, {K_Cars, MakeFn([=](const Value& Self_, Args A_) mutable -> Value {
Value v_S = A_[0];
return MakeArray(SpreadList({{S_261, false}, {Call(g_MixedFreight, Value(), {v_S, Value(5.0), Value(8.0), MakeArray({S_236, S_236, S_234, S_235})}), true}}));
return Value();
})}})}, {K_ElectricExpress, MakeObject({{K_Label, S_262}, {K_Period, S_263}, {K_Era, S_33}, {K_Tram, Value(false)}, {K_Bare, Value(false)}, {K_Speed, Value(28.0)}, {K_Cars, MakeFn([=](const Value& Self_, Args A_) mutable -> Value {
Value v_S = A_[0];
return MakeArray(SpreadList({{S_264, false}, {Call(g_Repeat, Value(), {S_265, CallMethod(v_S, K_Integer, {Value(3.0), Value(6.0)})}), true}}));
return Value();
})}})}, {K_StreamlinedDiesel, MakeObject({{K_Label, S_266}, {K_Period, S_267}, {K_Era, S_33}, {K_Tram, Value(false)}, {K_Bare, Value(true)}, {K_Speed, Value(28.0)}, {K_Cars, MakeFn([=](const Value& Self_, Args A_) mutable -> Value {
Value v_S = A_[0];
return MakeArray(SpreadList({{S_268, false}, {(Truthy(CallMethod(v_S, K_Chance, {Value(0.6)})) ? Value(MakeArray({S_269})) : Value(MakeArray(Args()))), true}, {Call(g_Repeat, Value(), {S_270, CallMethod(v_S, K_Integer, {Value(2.0), Value(4.0)})}), true}, {S_271, false}}));
return Value();
})}})}, {K_HoodFreight, MakeObject({{K_Label, S_272}, {K_Period, S_273}, {K_Era, S_33}, {K_Tram, Value(false)}, {K_Bare, Value(false)}, {K_Speed, Value(19.0)}, {K_Cars, MakeFn([=](const Value& Self_, Args A_) mutable -> Value {
Value v_S = A_[0];
return MakeArray(SpreadList({{Call(g_Repeat, Value(), {S_274, CallMethod(v_S, K_Integer, {Value(1.0), Value(2.0)})}), true}, {Call(g_MixedFreight, Value(), {v_S, Value(5.0), Value(8.0), MakeArray({S_73, S_234, S_235, S_73, S_236})}), true}}));
return Value();
})}})}, {K_RailcarUnit, MakeObject({{K_Label, S_190}, {K_Period, S_275}, {K_Era, S_33}, {K_Tram, Value(false)}, {K_Bare, Value(false)}, {K_Speed, Value(22.0)}, {K_Cars, MakeFn([=](const Value& Self_, Args A_) mutable -> Value {
Value v_S = A_[0];
return Call(g_Repeat, Value(), {S_189, CallMethod(v_S, K_Integer, {Value(1.0), Value(3.0)})});
return Value();
})}})}, {K_SteamPassenger, MakeObject({{K_Label, S_276}, {K_Period, S_277}, {K_Era, S_32}, {K_Tram, Value(false)}, {K_Bare, Value(false)}, {K_Speed, Value(22.0)}, {K_Cars, MakeFn([=](const Value& Self_, Args A_) mutable -> Value {
Value v_S = A_[0];
return MakeArray(SpreadList({{S_278, false}, {S_279, false}, {Call(g_Repeat, Value(), {S_280, CallMethod(v_S, K_Integer, {Value(3.0), Value(5.0)})}), true}}));
return Value();
})}})}, {K_SteamFreight, MakeObject({{K_Label, S_281}, {K_Period, S_282}, {K_Era, S_32}, {K_Tram, Value(false)}, {K_Bare, Value(false)}, {K_Speed, Value(14.0)}, {K_Cars, MakeFn([=](const Value& Self_, Args A_) mutable -> Value {
Value v_S = A_[0];
return MakeArray(SpreadList({{S_278, false}, {S_279, false}, {Call(g_MixedFreight, Value(), {v_S, Value(5.0), Value(8.0), MakeArray({S_73, S_73, S_235, S_234})}), true}}));
return Value();
})}})}, {K_InterurbanTrain, MakeObject({{K_Label, S_283}, {K_Period, S_284}, {K_Era, S_32}, {K_Tram, Value(true)}, {K_Bare, Value(false)}, {K_Speed, Value(15.0)}, {K_Cars, MakeFn([=](const Value& Self_, Args A_) mutable -> Value {
Value v_S = A_[0];
return Call(g_Repeat, Value(), {S_240, CallMethod(v_S, K_Integer, {Value(3.0), Value(4.0)})});
return Value();
})}})}, {K_PushPullRegional, MakeObject({{K_Label, S_285}, {K_Period, S_250}, {K_Era, S_30}, {K_Tram, Value(false)}, {K_Bare, Value(false)}, {K_Speed, Value(30.0)}, {K_Cars, MakeFn([=](const Value& Self_, Args A_) mutable -> Value {
Value v_S = A_[0];
return MakeArray(SpreadList({{S_261, false}, {Call(g_Repeat, Value(), {S_252, CallMethod(v_S, K_Integer, {Value(2.0), Value(4.0)})}), true}, {S_251, false}}));
return Value();
})}})}, {K_BilevelPushPull, MakeObject({{K_Label, S_286}, {K_Period, S_244}, {K_Era, S_30}, {K_Tram, Value(false)}, {K_Bare, Value(false)}, {K_Speed, Value(29.0)}, {K_Cars, MakeFn([=](const Value& Self_, Args A_) mutable -> Value {
Value v_S = A_[0];
return MakeArray(SpreadList({{S_261, false}, {Call(g_Repeat, Value(), {S_255, CallMethod(v_S, K_Integer, {Value(2.0), Value(4.0)})}), true}, {S_254, false}}));
return Value();
})}})}, {K_ContainerExpress, MakeObject({{K_Label, S_287}, {K_Period, S_247}, {K_Era, S_30}, {K_Tram, Value(false)}, {K_Bare, Value(false)}, {K_Speed, Value(25.0)}, {K_Cars, MakeFn([=](const Value& Self_, Args A_) mutable -> Value {
Value v_S = A_[0];
return MakeArray(SpreadList({{Call(g_Repeat, Value(), {S_261, CallMethod(v_S, K_Integer, {Value(1.0), Value(2.0)})}), true}, {Call(g_Repeat, Value(), {S_236, CallMethod(v_S, K_Integer, {Value(6.0), Value(9.0)})}), true}}));
return Value();
})}})}, {K_UnitTankTrain, MakeObject({{K_Label, S_288}, {K_Period, S_289}, {K_Era, S_33}, {K_Tram, Value(false)}, {K_Bare, Value(false)}, {K_Speed, Value(18.0)}, {K_Cars, MakeFn([=](const Value& Self_, Args A_) mutable -> Value {
Value v_S = A_[0];
return MakeArray(SpreadList({{Call(g_Repeat, Value(), {S_274, CallMethod(v_S, K_Integer, {Value(2.0), Value(3.0)})}), true}, {Call(g_Repeat, Value(), {S_234, CallMethod(v_S, K_Integer, {Value(5.0), Value(8.0)})}), true}}));
return Value();
})}})}, {K_ElectricFreight, MakeObject({{K_Label, S_290}, {K_Period, S_291}, {K_Era, S_33}, {K_Tram, Value(false)}, {K_Bare, Value(false)}, {K_Speed, Value(20.0)}, {K_Cars, MakeFn([=](const Value& Self_, Args A_) mutable -> Value {
Value v_S = A_[0];
return MakeArray(SpreadList({{S_264, false}, {Call(g_MixedFreight, Value(), {v_S, Value(5.0), Value(8.0), MakeArray({S_73, S_234, S_235, S_73})}), true}}));
return Value();
})}})}, {K_DieselExpress, MakeObject({{K_Label, S_292}, {K_Period, S_293}, {K_Era, S_33}, {K_Tram, Value(false)}, {K_Bare, Value(false)}, {K_Speed, Value(27.0)}, {K_Cars, MakeFn([=](const Value& Self_, Args A_) mutable -> Value {
Value v_S = A_[0];
return MakeArray(SpreadList({{S_268, false}, {S_269, false}, {Call(g_Repeat, Value(), {S_265, CallMethod(v_S, K_Integer, {Value(3.0), Value(5.0)})}), true}}));
return Value();
})}})}, {K_StainlessElectricExpress, MakeObject({{K_Label, S_294}, {K_Period, S_295}, {K_Era, S_33}, {K_Tram, Value(false)}, {K_Bare, Value(true)}, {K_Speed, Value(31.0)}, {K_Cars, MakeFn([=](const Value& Self_, Args A_) mutable -> Value {
Value v_S = A_[0];
return MakeArray(SpreadList({{S_296, false}, {Call(g_Repeat, Value(), {S_270, CallMethod(v_S, K_Integer, {Value(3.0), Value(5.0)})}), true}, {S_271, false}}));
return Value();
})}})}, {K_BranchLocal, MakeObject({{K_Label, S_297}, {K_Period, S_298}, {K_Era, S_33}, {K_Tram, Value(false)}, {K_Bare, Value(false)}, {K_Speed, Value(16.0)}, {K_Cars, MakeFn([=](const Value& Self_, Args A_) mutable -> Value {
Value v_S = A_[0];
return MakeArray(SpreadList({{S_274, false}, {Call(g_Repeat, Value(), {S_280, CallMethod(v_S, K_Integer, {Value(2.0), Value(3.0)})}), true}}));
return Value();
})}})}, {K_BoxcabExpress, MakeObject({{K_Label, S_299}, {K_Period, S_300}, {K_Era, S_32}, {K_Tram, Value(false)}, {K_Bare, Value(false)}, {K_Speed, Value(23.0)}, {K_Cars, MakeFn([=](const Value& Self_, Args A_) mutable -> Value {
Value v_S = A_[0];
return MakeArray(SpreadList({{S_301, false}, {Call(g_Repeat, Value(), {S_280, CallMethod(v_S, K_Integer, {Value(3.0), Value(5.0)})}), true}}));
return Value();
})}})}, {K_DoubleHeadedSteam, MakeObject({{K_Label, S_302}, {K_Period, S_303}, {K_Era, S_32}, {K_Tram, Value(false)}, {K_Bare, Value(false)}, {K_Speed, Value(24.0)}, {K_Cars, MakeFn([=](const Value& Self_, Args A_) mutable -> Value {
Value v_S = A_[0];
return MakeArray(SpreadList({{S_278, false}, {S_279, false}, {S_278, false}, {S_279, false}, {Call(g_Repeat, Value(), {S_280, CallMethod(v_S, K_Integer, {Value(4.0), Value(6.0)})}), true}}));
return Value();
})}})}, {K_CoalDrag, MakeObject({{K_Label, S_304}, {K_Period, S_282}, {K_Era, S_32}, {K_Tram, Value(false)}, {K_Bare, Value(false)}, {K_Speed, Value(11.0)}, {K_Cars, MakeFn([=](const Value& Self_, Args A_) mutable -> Value {
Value v_S = A_[0];
return MakeArray(SpreadList({{S_278, false}, {S_279, false}, {Call(g_Repeat, Value(), {S_235, CallMethod(v_S, K_Integer, {Value(6.0), Value(9.0)})}), true}}));
return Value();
})}})}, {K_MixedTrain, MakeObject({{K_Label, S_305}, {K_Period, S_306}, {K_Era, S_32}, {K_Tram, Value(false)}, {K_Bare, Value(false)}, {K_Speed, Value(13.0)}, {K_Cars, MakeFn([=](const Value& Self_, Args A_) mutable -> Value {
Value v_S = A_[0];
return MakeArray(SpreadList({{S_278, false}, {S_279, false}, {Call(g_MixedFreight, Value(), {v_S, Value(2.0), Value(4.0), MakeArray({S_73, S_234, S_73})}), true}, {Call(g_Repeat, Value(), {S_280, CallMethod(v_S, K_Integer, {Value(1.0), Value(2.0)})}), true}}));
return Value();
})}})}});
g_JackknifeAngle = Value(0.62);
g_LoadStepFractions = MakeArray({Value(0.0), Value(0.38), Value(0.68), Value(1.0)});
g_CrashFieldRepository = MakeClass([=](const Value& This, Args A_) mutable -> Value {
Set(This, K_Displacement, Value());
Set(This, K_Channels, Value());
Set(This, K_RowMean, Value());
Set(This, K_VertexTotal, Value());
Set(This, K_Header, Value());
Value v_Header = A_[0];
Value v_Bytes = A_[1];
Set(This, K_Header, v_Header);
Value v_Total = Mul(Get(v_Header, K_LongCount), Get(v_Header, K_RingCount));
Value v_FrameTotal = Mul(Get(Get(v_Header, K_Cases), K_length), Get(v_Header, K_FrameCount));
Set(This, K_VertexTotal, v_Total);
Set(P2{This, NewTyped(TypedKind::Int16, {Mul(Mul(v_FrameTotal, v_Total), Value(3.0))})}, K_Displacement);
Set(P2{This, NewTyped(TypedKind::Uint8, {Mul(Mul(v_FrameTotal, v_Total), Value(2.0))})}, K_Channels);
Set(P2{This, NewTyped(TypedKind::Float32, {Mul(Mul(v_FrameTotal, Get(v_Header, K_LongCount)), Value(3.0))})}, K_RowMean);
Value v_Cursor = Value(0.0);
{
Value v_F = Value(0.0);
for (; Lt(v_F, v_FrameTotal); PostAdd(v_F, 1.0)) {
{
{
Value v_Axis = Value(0.0);
for (; Lt(v_Axis, Value(3.0)); PostAdd(v_Axis, 1.0)) {
{
Value v_Reading = Value(0.0);
{
Value v_I = Value(0.0);
for (; Lt(v_I, v_Total); PostAdd(v_I, 1.0)) {
{
(v_Reading = Shr(Shl(Add(v_Reading, (BitOr(GetIndex(v_Bytes, Add(v_Cursor, v_I)), Shl(GetIndex(v_Bytes, Add(Add(v_Cursor, v_Total), v_I)), Value(8.0))))), Value(16.0)), Value(16.0)));
SetIndex(P3{Get(This, K_Displacement), Add(Mul((Add(Mul(v_F, v_Total), v_I)), Value(3.0)), v_Axis), v_Reading});
([&]() -> Value { Value o_ = Get(This, K_RowMean); Value i_ = Add(Mul((Add(Mul(v_F, Get(v_Header, K_LongCount)), (BitOr(Div(v_I, Get(v_Header, K_RingCount)), Value(0.0))))), Value(3.0)), v_Axis); Value r_ = Add(P2{GetIndex(o_, i_), Div(Div(v_Reading, Value(4000.0)), Get(v_Header, K_RingCount))}); SetIndex(o_, i_, r_); return r_; }());
}
}
}
(v_Cursor = Add(P2{v_Cursor, Mul(v_Total, Value(2.0))}));
}
}
}
{
Value v_Channel = Value(0.0);
for (; Lt(v_Channel, Value(2.0)); PostAdd(v_Channel, 1.0)) {
{
{
Value v_I = Value(0.0);
for (; Lt(v_I, v_Total); PostAdd(v_I, 1.0)) {
SetIndex(P3{Get(This, K_Channels), Add(Mul((Add(Mul(v_F, v_Total), v_I)), Value(2.0)), v_Channel), GetIndex(v_Bytes, Add(v_Cursor, v_I))});
}
}
(v_Cursor = Add(P2{v_Cursor, v_Total}));
}
}
}
}
}
}
return Value();
}, {
});
g__CrashFieldRepository = g_CrashFieldRepository;
g_DamageBake = MakeClass([=](const Value& This, Args A_) mutable -> Value {
Set(This, K_Wx, NewTyped(TypedKind::Float64, {Value(4.0)}));
Set(This, K_Wt, NewTyped(TypedKind::Float64, {Value(4.0)}));
Set(This, K_Loads, Value());
Set(This, K_Repository, Value());
Set(This, K_HalfWidth, Value());
Set(This, K_MidY, Value());
Set(This, K_HalfHeight, Value());
Value v_Repository = A_[0];
Value v_Loads = A_[1];
Value v_HalfWidth = A_[2];
Value v_FloorY = A_[3];
Value v_RoofY = A_[4];
Set(This, K_Repository, v_Repository);
Set(P2{This, CallMethod(v_Loads, K_filter, {MakeFn([=](const Value& Self_, Args A_) mutable -> Value {
Value v_Load = A_[0];
return Value(Gt(Get(v_Load, K_Severity), Value(0.01)));
return Value();
})})}, K_Loads);
Set(This, K_HalfWidth, v_HalfWidth);
Set(This, K_MidY, Div((Add(v_FloorY, v_RoofY)), Value(2.0)));
Set(This, K_HalfHeight, Div((Sub(v_RoofY, v_FloorY)), Value(2.0)));
return Value();
}, {
{K_QueryStruck, MakeFn([=](const Value& This, Args A_) mutable -> Value {
Value v_X = A_[0];
return CallMethod(Get(This, K_Loads), K_some, {MakeFn([=](const Value& Self_, Args A_) mutable -> Value {
Value v_Load = A_[0];
return (SEq(Get(v_Load, K_Case), S_3) ? Value(Value(true)) : Value((SEq(Get(v_Load, K_Case), S_0) ? Value(Value(Lt(P2{Math_abs({Sub(v_X, Get(v_Load, K_LocusX))}), Value(6.5)}))) : Value(Value(Lt(P2{Math_abs({Sub(v_X, Get(v_Load, K_LocusX))}), Value(4.2)}))))));
return Value();
})});
return Value();
})},
{K_Displace, MakeFn([=](const Value& This, Args A_) mutable -> Value {
Value v_X = A_[0];
Value v_Y = A_[1];
Value v_Z = A_[2];
Value v_Out = A_[3];
Value v_Smooth = A_[4];
SetIndex(P3{v_Out, Value(0.0), SetIndex(P3{v_Out, Value(1.0), SetIndex(P3{v_Out, Value(2.0), SetIndex(P3{v_Out, Value(3.0), SetIndex(P3{v_Out, Value(4.0), Value(0.0)})})})})});
Value t372_ = Get(This, K_Repository);
Value v_Header = Get(t372_, K_Header);
Value v_A = Div(v_Z, Get(This, K_HalfWidth));
Value v_B = Div((Sub(v_Y, Get(This, K_MidY))), Get(This, K_HalfHeight));
Value v_Reach = Math_max({Math_abs({v_A}), Math_abs({v_B}), Value(0.000001)});
Value v_SkinShare = Pow(P2{Math_min({Value(1.0), v_Reach}), Value(1.4)});
{
Value t373_ = Iter(Get(This, K_Loads));
for (size_t t374_ = 0u; t374_ < Length(t373_); ++t374_) {
Value v_Load = ElementAt(t373_, t374_);
{
Value v_CaseIndex = CallMethod(Get(v_Header, K_Cases), K_findIndex, {MakeFn([=](const Value& Self_, Args A_) mutable -> Value {
Value v_Entry = A_[0];
return Value(SEq(Get(v_Entry, K_Name), Get(v_Load, K_Case)));
return Value();
})});
Value v_Along = (Truthy(Get(v_Load, K_Reversed)) ? Value(Neg(Value(1.0))) : Value(Value(1.0)));
Value v_Side = (Truthy(Get(v_Load, K_Mirrored)) ? Value(Neg(Value(1.0))) : Value(Value(1.0)));
Value v_Lx = (SEq(Get(v_Load, K_Case), S_0) ? Value(Mul((Sub(v_X, Get(v_Load, K_LocusX))), v_Along)) : Value(Add(Div(Get(v_Header, K_Span), Value(2.0)), Mul((Sub(v_X, Get(v_Load, K_LocusX))), v_Along))));
Value v_Severity = Math_min({Value(1.0), Get(v_Load, K_Severity)});
Value v_Step = Value(1.0);
while ((Lt(v_Step, Value(3.0)) && Gt(v_Severity, GetIndex(g_LoadStepFractions, v_Step)))) {
PostAdd(v_Step, 1.0);
}
Value v_Mix = Div((Sub(v_Severity, GetIndex(g_LoadStepFractions, Sub(v_Step, Value(1.0))))), (Sub(GetIndex(g_LoadStepFractions, v_Step), GetIndex(g_LoadStepFractions, Sub(v_Step, Value(1.0))))));
if ((SEq(Get(v_Load, K_Case), S_6) && ((Lt(v_Lx, Value(0.0)) || Gt(v_Lx, Get(v_Header, K_Span)))))) {
{
Value v_Angle = Mul(Mul(Mul(((Lt(v_Lx, Value(0.0)) ? Value(Value(1.0)) : Value(Neg(Value(1.0))))), g_JackknifeAngle), Value(0.5)), v_Severity);
Value v_Dx = Sub(v_Lx, Div(Get(v_Header, K_Span), Value(2.0)));
Value v_Lz = Mul(v_Z, v_Side);
([&]() -> Value { Value o_ = v_Out; Value i_ = Value(0.0); Value r_ = Add(P2{GetIndex(o_, i_), Mul(P2{(Sub(P2{Add(P2{Mul(P2{v_Dx, Math_cos({v_Angle})}), Mul(P2{v_Lz, Math_sin({v_Angle})})}), v_Dx})), v_Along})}); SetIndex(o_, i_, r_); return r_; }());
([&]() -> Value { Value o_ = v_Out; Value i_ = Value(2.0); Value r_ = Add(P2{GetIndex(o_, i_), Mul(P2{(Sub(P2{Add(P2{Mul(P2{Neg(v_Dx), Math_sin({v_Angle})}), Mul(P2{v_Lz, Math_cos({v_Angle})})}), v_Lz})), v_Side})}); SetIndex(o_, i_, r_); return r_; }());
continue;
}
}
if ((Gt(v_Lx, Get(v_Header, K_Span)) || Lt(v_Lx, Value(0.0)))) {
{
if ((!SEq(Get(v_Load, K_Case), S_3) && !((SEq(Get(v_Load, K_Case), S_0) && Lt(v_Lx, Value(0.0)))))) {
continue;
}
if (SEq(Get(v_Load, K_Case), S_3)) {
{
(v_Lx = Mod((Add(Mod(v_Lx, (Mul(Value(2.0), Get(v_Header, K_Span)))), Mul(Value(2.0), Get(v_Header, K_Span)))), (Mul(Value(2.0), Get(v_Header, K_Span)))));
if (Gt(v_Lx, Get(v_Header, K_Span))) {
(v_Lx = Sub(Mul(Value(2.0), Get(v_Header, K_Span)), v_Lx));
}
}
} else {
(v_Lx = Value(0.0));
}
}
}
Value v_Ring = Mul(P2{Div(P2{F_SquareParameter(Value(), {Mul(Div(v_A, v_Reach), v_Side), Div(v_B, v_Reach)}), Value(8.0)}), Get(v_Header, K_RingCount)});
Value v_Row = Mul(Div(v_Lx, Get(v_Header, K_Span)), (Sub(Get(v_Header, K_LongCount), Value(1.0))));
Value t375_ = v_Out;
Value v_Bx = GetIndex(t375_, Value(0.0));
Value v_By = GetIndex(t375_, Value(1.0));
Value v_Bz = GetIndex(t375_, Value(2.0));
{
Value v_Which = Value(0.0);
for (; Lt(v_Which, Value(2.0)); PostAdd(v_Which, 1.0)) {
{
Value v_Weight = (Truthy(v_Which) ? Value(v_Mix) : Value(Sub(Value(1.0), v_Mix)));
Value v_FrameIndex = Add(Sub(v_Step, Value(2.0)), v_Which);
if ((Le(v_Weight, Value(0.0)) || Lt(v_FrameIndex, Value(0.0)))) {
continue;
}
CallMethod(This, K_Accumulate, {Add(Mul(v_CaseIndex, Get(v_Header, K_FrameCount)), v_FrameIndex), v_Row, v_Ring, v_Weight, v_SkinShare, v_Along, v_Side, v_Out, v_Smooth});
}
}
}
if ((SEq(Get(v_Load, K_Case), S_8) && Gt(P2{Math_hypot({Sub(GetIndex(v_Out, Value(0.0)), v_Bx), Sub(GetIndex(v_Out, Value(1.0)), v_By), Sub(GetIndex(v_Out, Value(2.0)), v_Bz)}), Value(0.95)}))) {
SetIndex(P3{v_Out, Value(4.0), Math_max({GetIndex(v_Out, Value(4.0)), Value(2.4)})});
}
}
}
}
Value v_Gain = Div(Get(This, K_HalfWidth), Get(v_Header, K_HalfWidth));
([&]() -> Value { Value o_ = v_Out; Value i_ = Value(0.0); Value r_ = Mul(P2{GetIndex(o_, i_), Math_min({Value(1.15), v_Gain})}); SetIndex(o_, i_, r_); return r_; }());
([&]() -> Value { Value o_ = v_Out; Value i_ = Value(1.0); Value r_ = Mul(P2{GetIndex(o_, i_), Div(Get(This, K_HalfHeight), Get(v_Header, K_HalfHeight))}); SetIndex(o_, i_, r_); return r_; }());
([&]() -> Value { Value o_ = v_Out; Value i_ = Value(2.0); Value r_ = Mul(P2{GetIndex(o_, i_), v_Gain}); SetIndex(o_, i_, r_); return r_; }());
return Value();
})},
{K_Accumulate, MakeFn([=](const Value& This, Args A_) mutable -> Value {
Value v_FrameIndex = A_[0];
Value v_Row = A_[1];
Value v_Ring = A_[2];
Value v_Weight = A_[3];
Value v_SkinShare = A_[4];
Value v_Along = A_[5];
Value v_Side = A_[6];
Value v_Out = A_[7];
Value v_Smooth = A_[8];
Value t376_ = Get(Get(This, K_Repository), K_Header);
Value v_LongCount = Get(t376_, K_LongCount);
Value v_RingCount = Get(t376_, K_RingCount);
Value t377_ = Get(This, K_Repository);
Value v_Displacement = Get(t377_, K_Displacement);
Value v_Channels = Get(t377_, K_Channels);
Value v_RowMean = Get(t377_, K_RowMean);
Value v_VertexTotal = Get(t377_, K_VertexTotal);
Value v_Ri = Math_min({Sub(v_LongCount, Value(2.0)), Math_floor({v_Row})});
Value v_Ci = Math_floor({v_Ring});
Value v_Fr = Sub(v_Row, v_Ri);
Value v_Fc = Sub(v_Ring, v_Ci);
if (Truthy(v_Smooth)) {
{
F_CubicWeights(Value(), {v_Fr, Get(This, K_Wx)});
F_CubicWeights(Value(), {v_Fc, Get(This, K_Wt)});
}
} else {
{
SetIndex(P3{Get(This, K_Wx), Value(0.0), SetIndex(P3{Get(This, K_Wx), Value(3.0), SetIndex(P3{Get(This, K_Wt), Value(0.0), SetIndex(P3{Get(This, K_Wt), Value(3.0), Value(0.0)})})})});
SetIndex(P3{Get(This, K_Wx), Value(1.0), Sub(Value(1.0), v_Fr)});
SetIndex(P3{Get(This, K_Wx), Value(2.0), v_Fr});
SetIndex(P3{Get(This, K_Wt), Value(1.0), Sub(Value(1.0), v_Fc)});
SetIndex(P3{Get(This, K_Wt), Value(2.0), v_Fc});
}
}
Value v_Dx = Value(0.0);
Value v_Dy = Value(0.0);
Value v_Dz = Value(0.0);
Value v_Strain = Value(0.0);
Value v_Rupture = Value(0.0);
Value v_Origin = Mul(v_FrameIndex, v_VertexTotal);
{
Value v_I = Value(0.0);
for (; Lt(v_I, Value(4.0)); PostAdd(v_I, 1.0)) {
{
if (SEq(GetIndex(Get(This, K_Wx), v_I), Value(0.0))) {
continue;
}
Value v_R = Math_max({Value(0.0), Math_min({Sub(v_LongCount, Value(1.0)), Sub(Add(v_Ri, v_I), Value(1.0))})});
{
Value v_J = Value(0.0);
for (; Lt(v_J, Value(4.0)); PostAdd(v_J, 1.0)) {
{
Value v_W = Mul(GetIndex(Get(This, K_Wx), v_I), GetIndex(Get(This, K_Wt), v_J));
if (SEq(v_W, Value(0.0))) {
continue;
}
Value v_K = Add(Add(v_Origin, Mul(v_R, v_RingCount)), Mod((Add(Sub(Add(v_Ci, v_J), Value(1.0)), v_RingCount)), v_RingCount));
(v_Dx = Add(P2{v_Dx, Mul(v_W, GetIndex(v_Displacement, Mul(v_K, Value(3.0))))}));
(v_Dy = Add(P2{v_Dy, Mul(v_W, GetIndex(v_Displacement, Add(Mul(v_K, Value(3.0)), Value(1.0))))}));
(v_Dz = Add(P2{v_Dz, Mul(v_W, GetIndex(v_Displacement, Add(Mul(v_K, Value(3.0)), Value(2.0))))}));
(v_Strain = Add(P2{v_Strain, Mul(v_W, GetIndex(v_Channels, Mul(v_K, Value(2.0))))}));
(v_Rupture = Add(P2{v_Rupture, Mul(v_W, GetIndex(v_Channels, Add(Mul(v_K, Value(2.0)), Value(1.0))))}));
}
}
}
}
}
}
Value v_MeanRow = Mul(P2{(Add(P2{Mul(v_FrameIndex, v_LongCount), Math_max({Value(0.0), Math_min({Sub(v_LongCount, Value(1.0)), Math_round({v_Row})})})})), Value(3.0)});
Value v_Inner = Sub(Value(1.0), v_SkinShare);
([&]() -> Value { Value o_ = v_Out; Value i_ = Value(0.0); Value r_ = Add(P2{GetIndex(o_, i_), Mul(Mul(v_Weight, v_Along), (Add(Mul(Div(v_Dx, Value(4000.0)), v_SkinShare), Mul(GetIndex(v_RowMean, v_MeanRow), v_Inner))))}); SetIndex(o_, i_, r_); return r_; }());
([&]() -> Value { Value o_ = v_Out; Value i_ = Value(1.0); Value r_ = Add(P2{GetIndex(o_, i_), Mul(v_Weight, (Add(Mul(Div(v_Dy, Value(4000.0)), v_SkinShare), Mul(GetIndex(v_RowMean, Add(v_MeanRow, Value(1.0))), v_Inner))))}); SetIndex(o_, i_, r_); return r_; }());
([&]() -> Value { Value o_ = v_Out; Value i_ = Value(2.0); Value r_ = Add(P2{GetIndex(o_, i_), Mul(Mul(v_Weight, v_Side), (Add(Mul(Div(v_Dz, Value(4000.0)), v_SkinShare), Mul(GetIndex(v_RowMean, Add(v_MeanRow, Value(2.0))), v_Inner))))}); SetIndex(o_, i_, r_); return r_; }());
SetIndex(P3{v_Out, Value(3.0), Math_max({GetIndex(v_Out, Value(3.0)), Mul(P2{Mul(P2{Div(P2{Math_max({Value(0.0), v_Strain}), Value(255.0)}), v_Weight}), (Add(Value(0.4), Mul(Value(0.6), v_SkinShare)))})})});
([&]() -> Value { Value o_ = v_Out; Value i_ = Value(4.0); Value r_ = Add(P2{GetIndex(o_, i_), Mul(P2{Mul(P2{v_Weight, (Div(P2{Math_max({Value(0.0), v_Rupture}), Value(100.0)}))}), v_SkinShare})}); SetIndex(o_, i_, r_); return r_; }());
return Value();
})}});
g_Strike = MakeFn([=](const Value& Self_, Args A_) mutable -> Value {
Value v_Case = A_[0];
Value v_Severity = A_[1];
Value v_LocusX = A_[2];
Value v_S = A_[3];
return (MakeObject({{K_Case, v_Case}, {K_Severity, Math_max({Value(0.0), Math_min({Value(1.0), v_Severity})})}, {K_LocusX, v_LocusX}, {K_Reversed, CallMethod(v_S, K_Chance, {Value(0.5)})}, {K_Mirrored, CallMethod(v_S, K_Chance, {Value(0.5)})}}));
return Value();
});
g_Crush = MakeFn([=](const Value& Self_, Args A_) mutable -> Value {
Value v_Severity = A_[0];
Value v_HalfLength = A_[1];
Value v_Front = A_[2];
Value v_S = A_[3];
return (MakeObject({{K_Case, S_0}, {K_Severity, Math_max({Value(0.0), Math_min({Value(1.0), v_Severity})})}, {K_LocusX, (Truthy(v_Front) ? Value(v_HalfLength) : Value(Neg(v_HalfLength)))}, {K_Reversed, v_Front}, {K_Mirrored, CallMethod(v_S, K_Chance, {Value(0.5)})}}));
return Value();
});
g_DamageDefinitions = MakeObject({{K_Pristine, MakeObject({{K_Label, S_307}, {K_Stance, S_308}, {K_Soot, Value(0.02)}, {K_Rust, Value(0.02)}, {K_GlassLoss, Value(0.0)}, {K_SeveredGangways, Value(false)}, {K_Loads, MakeFn([=](const Value& Self_, Args A_) mutable -> Value {
return MakeArray(Args());
return Value();
})}})}, {K_Weathered, MakeObject({{K_Label, S_309}, {K_Stance, S_308}, {K_Soot, Value(0.18)}, {K_Rust, Value(0.3)}, {K_GlassLoss, Value(0.02)}, {K_SeveredGangways, Value(false)}, {K_Loads, MakeFn([=](const Value& Self_, Args A_) mutable -> Value {
return MakeArray(Args());
return Value();
})}})}, {K_Abandoned, MakeObject({{K_Label, S_310}, {K_Stance, S_308}, {K_Soot, Value(0.3)}, {K_Rust, Value(0.86)}, {K_GlassLoss, Value(0.62)}, {K_SeveredGangways, Value(false)}, {K_Loads, MakeFn([=](const Value& Self_, Args A_) mutable -> Value {
Value v__I = A_[0];
Value v__T = A_[1];
Value v_H = A_[2];
Value v_V = A_[3];
Value v_S = A_[4];
return (Truthy(CallMethod(v_S, K_Chance, {Value(0.45)})) ? Value(MakeArray({Call(g_Strike, Value(), {CallMethod(v_S, K_Choose, {MakeArray({S_2, S_5})}), Mul(P2{v_V, CallMethod(v_S, K_Range, {Value(0.25), Value(0.5)})}), Mul(P2{CallMethod(v_S, K_Range, {Neg(Value(0.55)), Value(0.55)}), v_H}), v_S})})) : Value(MakeArray(Args())));
return Value();
})}})}, {K_Derailed, MakeObject({{K_Label, S_311}, {K_Stance, S_311}, {K_Soot, Value(0.16)}, {K_Rust, Value(0.2)}, {K_GlassLoss, Value(0.16)}, {K_SeveredGangways, Value(true)}, {K_Loads, MakeFn([=](const Value& Self_, Args A_) mutable -> Value {
Value v_I = A_[0];
Value v__T = A_[1];
Value v_H = A_[2];
Value v_V = A_[3];
Value v_S = A_[4];
Value v_Out = MakeArray(Args());
if (SEq(v_I, Value(0.0))) {
CallMethod(v_Out, K_push, {Call(g_Crush, Value(), {Mul(v_V, Value(0.62)), v_H, Value(true), v_S})});
} else {
if (Truthy(CallMethod(v_S, K_Chance, {Value(0.6)}))) {
CallMethod(v_Out, K_push, {Call(g_Crush, Value(), {Mul(P2{v_V, CallMethod(v_S, K_Range, {Value(0.3), Value(0.6)})}), v_H, CallMethod(v_S, K_Chance, {Value(0.6)}), v_S})});
}
}
if (Truthy(CallMethod(v_S, K_Chance, {Value(0.6)}))) {
CallMethod(v_Out, K_push, {Call(g_Strike, Value(), {S_2, Mul(P2{v_V, CallMethod(v_S, K_Range, {Value(0.45), Value(0.85)})}), Mul(P2{CallMethod(v_S, K_Range, {Neg(Value(0.4)), Value(0.3)}), v_H}), v_S})});
}
return v_Out;
return Value();
})}})}, {K_Tilted, MakeObject({{K_Label, S_312}, {K_Stance, S_312}, {K_Soot, Value(0.18)}, {K_Rust, Value(0.22)}, {K_GlassLoss, Value(0.3)}, {K_SeveredGangways, Value(true)}, {K_Loads, MakeFn([=](const Value& Self_, Args A_) mutable -> Value {
Value v__I = A_[0];
Value v__T = A_[1];
Value v_H = A_[2];
Value v_V = A_[3];
Value v_S = A_[4];
Value v_Out = MakeArray({Call(g_Strike, Value(), {S_2, Mul(P2{v_V, CallMethod(v_S, K_Range, {Value(0.5), Value(0.9)})}), Mul(P2{CallMethod(v_S, K_Range, {Neg(Value(0.45)), Value(0.45)}), v_H}), v_S})});
if (Truthy(CallMethod(v_S, K_Chance, {Value(0.4)}))) {
CallMethod(v_Out, K_push, {Call(g_Crush, Value(), {Mul(v_V, Value(0.45)), v_H, CallMethod(v_S, K_Chance, {Value(0.5)}), v_S})});
}
return v_Out;
return Value();
})}})}, {K_Overturned, MakeObject({{K_Label, S_313}, {K_Stance, S_313}, {K_Soot, Value(0.22)}, {K_Rust, Value(0.25)}, {K_GlassLoss, Value(0.6)}, {K_SeveredGangways, Value(true)}, {K_Loads, MakeFn([=](const Value& Self_, Args A_) mutable -> Value {
Value v__I = A_[0];
Value v__T = A_[1];
Value v_H = A_[2];
Value v_V = A_[3];
Value v_S = A_[4];
Value v_Out = MakeArray({Call(g_Strike, Value(), {S_3, Mul(P2{v_V, CallMethod(v_S, K_Range, {Value(0.75), Value(1.0)})}), Value(0.0), v_S})});
if (Truthy(CallMethod(v_S, K_Chance, {Value(0.55)}))) {
CallMethod(v_Out, K_push, {Call(g_Strike, Value(), {CallMethod(v_S, K_Choose, {MakeArray({S_5, S_2})}), Mul(P2{v_V, CallMethod(v_S, K_Range, {Value(0.5), Value(0.9)})}), Mul(P2{CallMethod(v_S, K_Range, {Neg(Value(0.4)), Value(0.4)}), v_H}), v_S})});
}
return v_Out;
return Value();
})}})}, {K_Collided, MakeObject({{K_Label, S_314}, {K_Stance, S_314}, {K_Soot, Value(0.3)}, {K_Rust, Value(0.16)}, {K_GlassLoss, Value(0.35)}, {K_SeveredGangways, Value(true)}, {K_Loads, MakeFn([=](const Value& Self_, Args A_) mutable -> Value {
Value v_I = A_[0];
Value v__T = A_[1];
Value v_H = A_[2];
Value v_V = A_[3];
Value v_S = A_[4];
if (SEq(v_I, Value(0.0))) {
return MakeArray({Call(g_Crush, Value(), {v_V, v_H, Value(true), v_S}), Call(g_Crush, Value(), {Mul(v_V, Value(0.7)), v_H, Value(false), v_S})});
}
if (SEq(v_I, Value(1.0))) {
return MakeArray({Call(g_Crush, Value(), {Mul(v_V, Value(0.92)), v_H, Value(true), v_S}), Call(g_Crush, Value(), {Mul(v_V, Value(0.4)), v_H, Value(false), v_S})});
}
return (SEq(v_I, Value(2.0)) ? Value(MakeArray({Call(g_Crush, Value(), {Mul(v_V, Value(0.55)), v_H, Value(true), v_S})})) : Value(MakeArray({Call(g_Crush, Value(), {Mul(v_V, Value(0.22)), v_H, Value(true), v_S})})));
return Value();
})}})}, {K_Jackknifed, MakeObject({{K_Label, S_315}, {K_Stance, S_315}, {K_Soot, Value(0.18)}, {K_Rust, Value(0.18)}, {K_GlassLoss, Value(0.3)}, {K_SeveredGangways, Value(true)}, {K_Loads, MakeFn([=](const Value& Self_, Args A_) mutable -> Value {
Value v__I = A_[0];
Value v__T = A_[1];
Value v_H = A_[2];
Value v_V = A_[3];
Value v_S = A_[4];
Value v_Out = MakeArray({Call(g_Crush, Value(), {Mul(P2{v_V, CallMethod(v_S, K_Range, {Value(0.35), Value(0.6)})}), v_H, Value(true), v_S})});
if (Truthy(CallMethod(v_S, K_Chance, {Value(0.55)}))) {
CallMethod(v_Out, K_push, {Call(g_Strike, Value(), {S_6, Mul(P2{v_V, CallMethod(v_S, K_Range, {Value(0.7), Value(1.0)})}), Mul(P2{CallMethod(v_S, K_Range, {Neg(Value(0.15)), Value(0.15)}), v_H}), v_S})});
} else {
CallMethod(v_Out, K_push, {Call(g_Strike, Value(), {S_2, Mul(P2{v_V, CallMethod(v_S, K_Range, {Value(0.6), Value(0.95)})}), Mul(P2{CallMethod(v_S, K_Range, {Neg(Value(0.35)), Value(0.2)}), v_H}), v_S})});
}
return v_Out;
return Value();
})}})}, {K_TornOpen, MakeObject({{K_Label, S_316}, {K_Stance, S_308}, {K_Soot, Value(0.42)}, {K_Rust, Value(0.34)}, {K_GlassLoss, Value(0.45)}, {K_SeveredGangways, Value(true)}, {K_Loads, MakeFn([=](const Value& Self_, Args A_) mutable -> Value {
Value v_I = A_[0];
Value v__T = A_[1];
Value v_H = A_[2];
Value v_V = A_[3];
Value v_S = A_[4];
Value v_First = (SEq(Mod(v_I, Value(3.0)), Value(0.0)) ? Value(S_8) : Value((SEq(Mod(v_I, Value(3.0)), Value(1.0)) ? Value(S_7) : Value(S_5))));
Value v_Out = MakeArray({Call(g_Strike, Value(), {v_First, v_V, Mul(P2{CallMethod(v_S, K_Range, {Neg(Value(0.35)), Value(0.25)}), v_H}), v_S})});
if ((Truthy(CallMethod(v_S, K_Chance, {Value(0.5)})) && Gt(v_H, Value(9.0)))) {
CallMethod(v_Out, K_push, {Call(g_Strike, Value(), {CallMethod(v_S, K_Choose, {MakeArray({S_7, S_2})}), Mul(v_V, Value(0.8)), Mul(((Gt(Get(GetIndex(v_Out, Value(0.0)), K_LocusX), Value(0.0)) ? Value(Neg(Value(0.6))) : Value(Value(0.6)))), v_H), v_S})});
}
return v_Out;
return Value();
})}})}, {K_BurntOut, MakeObject({{K_Label, S_317}, {K_Stance, S_308}, {K_Soot, Value(1.0)}, {K_Rust, Value(0.72)}, {K_GlassLoss, Value(0.94)}, {K_SeveredGangways, Value(true)}, {K_Loads, MakeFn([=](const Value& Self_, Args A_) mutable -> Value {
Value v__I = A_[0];
Value v__T = A_[1];
Value v_H = A_[2];
Value v_V = A_[3];
Value v_S = A_[4];
return MakeArray({Call(g_Strike, Value(), {S_5, Mul(P2{v_V, CallMethod(v_S, K_Range, {Value(0.42), Value(0.75)})}), Mul(P2{CallMethod(v_S, K_Range, {Neg(Value(0.4)), Value(0.4)}), v_H}), v_S})});
return Value();
})}})}});
g_PlanPrism = MakeFn([=](const Value& Self_, Args A_) mutable -> Value {
Value v_A = A_[0];
Value v_Outline = A_[1];
Value v_Low = A_[2];
Value v_High = A_[3];
Value v_Bevel = A_[4];
if (IsUndef(v_Bevel)) v_Bevel = Value(0.014);
CallMethod(v_A, K_Within, {F_PlaceAt(Value(), {Value(0.0), Value(0.0), Value(0.0), Value(0.0), Value(0.0), Div(Value(3.141592653589793), Value(2.0))}), MakeFn([=](const Value& Self_, Args A_) mutable -> Value {
return CallMethod(v_A, K_Prism, {F_FilletOutline(Value(), {v_Outline, Value(4.0)}), MakeArray(Args()), Neg(v_High), Neg(v_Low), v_Bevel});
return Value();
})});
return Value();
});
g_CouplingDefinitions = MakeObject({{K_Knuckle, MakeObject({{K_Label, S_319}, {K_Reach, Value(0.46)}, {K_Height, Value(0.88)}, {K_Setback, Value(0.35)}, {K_Construct, MakeFn([=](const Value& This, Args A_) mutable -> Value {
Value v_A = A_[0];
Value v_Reach = A_[1];
Set(v_A, K_Finish, Get(g_Finishes, K_CastSteel));
CallMethod(v_A, K_Box, {Mul(v_Reach, Value(0.36)), Value(0.0), Value(0.0), Mul(v_Reach, Value(0.72)), Value(0.15), Value(0.13), Value(0.02)});
Call(g_PlanPrism, Value(), {v_A, MakeArray({MakeArray({Sub(v_Reach, Value(0.26)), Neg(Value(0.08)), Value(0.03)}), MakeArray({Sub(v_Reach, Value(0.2)), Neg(Value(0.17)), Value(0.05)}), MakeArray({Add(v_Reach, Value(0.02)), Neg(Value(0.2)), Value(0.05)}), MakeArray({Add(v_Reach, Value(0.05)), Neg(Value(0.12)), Value(0.03)}), MakeArray({Sub(v_Reach, Value(0.07)), Neg(Value(0.06)), Value(0.05)}), MakeArray({Sub(v_Reach, Value(0.08)), Value(0.05), Value(0.04)}), MakeArray({Add(v_Reach, Value(0.03)), Value(0.13), Value(0.04)}), MakeArray({Add(v_Reach, Value(0.1)), Value(0.24), Value(0.03)}), MakeArray({Add(v_Reach, Value(0.03)), Value(0.25), Value(0.03)}), MakeArray({Sub(v_Reach, Value(0.12)), Value(0.16), Value(0.05)}), MakeArray({Sub(v_Reach, Value(0.26)), Value(0.08), Value(0.03)})}), Neg(Value(0.14)), Value(0.14), Value(0.02)});
Set(v_A, K_Finish, Get(g_Finishes, K_DarkSteel));
Call(g_PlanPrism, Value(), {v_A, MakeArray({MakeArray({Sub(v_Reach, Value(0.05)), Neg(Value(0.17)), Value(0.03)}), MakeArray({Add(v_Reach, Value(0.07)), Neg(Value(0.16)), Value(0.05)}), MakeArray({Add(v_Reach, Value(0.08)), Neg(Value(0.04)), Value(0.05)}), MakeArray({Add(v_Reach, Value(0.0)), Value(0.02), Value(0.03)}), MakeArray({Sub(v_Reach, Value(0.02)), Neg(Value(0.06)), Value(0.03)})}), Neg(Value(0.125)), Value(0.125), Value(0.018)});
CallMethod(v_A, K_Cylinder, {MakeArray({Add(v_Reach, Value(0.01)), Neg(Value(0.17)), Neg(Value(0.13))}), MakeArray({Add(v_Reach, Value(0.01)), Value(0.19), Neg(Value(0.13))}), Value(0.02), Value(10.0)});
F_Hose(Value(), {v_A, Sub(v_Reach, Value(0.34)), Neg(Value(0.02)), Value(0.34), Value(0.42), Value(0.34)});
Set(v_A, K_Finish, Get(g_Finishes, K_DarkSteel));
CallMethod(v_A, K_Tube, {F_RoundedPath(Value(), {MakeArray({MakeArray({Sub(v_Reach, Value(0.12)), Value(0.17), Value(0.0)}), MakeArray({Sub(v_Reach, Value(0.14)), Value(0.24), Value(0.05)}), MakeArray({Sub(v_Reach, Value(0.2)), Value(0.2), Value(0.6)}), MakeArray({Sub(v_Reach, Value(0.2)), Value(0.2), Value(1.15)}), MakeArray({Sub(v_Reach, Value(0.17)), Neg(Value(0.02)), Value(1.22)})}), Value(0.06)}), Value(0.013), Value(7.0)});
return Value();
})}, {K_ConstructFixed, MakeFn([=](const Value& This, Args A_) mutable -> Value {
Value v_A = A_[0];
Set(v_A, K_Finish, Get(g_Finishes, K_CastSteel));
CallMethod(v_A, K_Box, {Neg(Value(0.06)), Value(0.88), Value(0.0), Value(0.14), Value(0.34), Value(0.42), Value(0.03)});
CallMethod(v_A, K_Box, {Neg(Value(0.42)), Value(0.88), Value(0.0), Value(0.72), Value(0.3), Value(0.32), Value(0.02)});
return Value();
})}})}, {K_ScrewLink, MakeObject({{K_Label, S_320}, {K_Reach, Value(0.62)}, {K_Height, Value(1.03)}, {K_Setback, Value(0.05)}, {K_Construct, MakeFn([=](const Value& This, Args A_) mutable -> Value {
Value v_A = A_[0];
Value v_Reach = A_[1];
Set(v_A, K_Finish, Get(g_Finishes, K_CastSteel));
CallMethod(v_A, K_Prism, {F_FilletOutline(Value(), {MakeArray({MakeArray({Value(0.0), Neg(Value(0.05)), Value(0.02)}), MakeArray({Value(0.2), Neg(Value(0.055)), Value(0.03)}), MakeArray({Value(0.3), Neg(Value(0.03)), Value(0.05)}), MakeArray({Value(0.31), Value(0.09), Value(0.04)}), MakeArray({Value(0.25), Value(0.12), Value(0.03)}), MakeArray({Value(0.21), Value(0.05), Value(0.03)}), MakeArray({Value(0.12), Value(0.055), Value(0.04)}), MakeArray({Value(0.0), Value(0.05), Value(0.02)})}), Value(4.0)}), MakeArray(Args()), Neg(Value(0.03)), Value(0.03), Value(0.01)});
Set(v_A, K_Finish, Get(g_Finishes, K_DarkSteel));
{
Value t381_ = Iter(MakeArray({Neg(Value(1.0)), Value(1.0)}));
for (size_t t382_ = 0u; t382_ < Length(t381_); ++t382_) {
Value v_Side = ElementAt(t381_, t382_);
CallMethod(v_A, K_Tube, {F_RoundedPath(Value(), {MakeArray({MakeArray({Value(0.24), Value(0.02), Mul(v_Side, Value(0.05))}), MakeArray({Value(0.4), Neg(Value(0.05)), Mul(v_Side, Value(0.055))}), MakeArray({Sub(v_Reach, Value(0.04)), Neg(Value(0.06)), Mul(v_Side, Value(0.055))})}), Value(0.05)}), Value(0.017), Value(8.0)});
}
}
CallMethod(v_A, K_Cylinder, {MakeArray({Value(0.36), Neg(Value(0.05)), Value(0.0)}), MakeArray({Add(v_Reach, Value(0.04)), Neg(Value(0.06)), Value(0.0)}), Value(0.024), Value(12.0)});
CallMethod(v_A, K_Cylinder, {MakeArray({Value(0.48), Neg(Value(0.06)), Value(0.0)}), MakeArray({Value(0.48), Neg(Value(0.3)), Value(0.0)}), Value(0.012), Value(8.0)});
CallMethod(v_A, K_Dome, {Value(0.48), Neg(Value(0.3)), Value(0.0), Value(0.032), Value(0.04), Value(0.0), Neg(Value(1.0)), Value(0.0), Value(10.0), Value(3.0)});
F_Hose(Value(), {v_A, Value(0.02), Neg(Value(0.04)), Value(0.32), Sub(v_Reach, Value(0.02)), Value(0.3)});
F_Hose(Value(), {v_A, Value(0.02), Neg(Value(0.04)), Neg(Value(0.32)), Sub(v_Reach, Value(0.02)), Value(0.28)});
return Value();
})}, {K_ConstructFixed, MakeFn([=](const Value& This, Args A_) mutable -> Value {
Value v_A = A_[0];
{
Value t383_ = Iter(MakeArray({Neg(Value(1.0)), Value(1.0)}));
for (size_t t384_ = 0u; t384_ < Length(t383_); ++t384_) {
Value v_Side = ElementAt(t383_, t384_);
{
Set(v_A, K_Finish, Get(g_Finishes, K_CastSteel));
CallMethod(v_A, K_Box, {Neg(Value(0.02)), Value(1.05), Mul(v_Side, Value(0.875)), Value(0.05), Value(0.36), Value(0.36), Value(0.012)});
CallMethod(v_A, K_Lathe, {MakeArray({MakeArray({Value(0.15), Value(0.0)}), MakeArray({Value(0.13), Value(0.04)}), MakeArray({Value(0.12), Value(0.3)}), MakeArray({Value(0.128), Value(0.31)}), MakeArray({Value(0.128), Value(0.34)}), MakeArray({Value(0.1), Value(0.34)})}), Value(26.0), S_9, Value(0.0), Value(1.05), Mul(v_Side, Value(0.875))});
Set(v_A, K_Finish, Get(g_Finishes, K_WheelTread));
CallMethod(v_A, K_Lathe, {MakeArray({MakeArray({Value(0.088), Value(0.3)}), MakeArray({Value(0.088), Value(0.55)})}), Value(22.0), S_9, Value(0.0), Value(1.05), Mul(v_Side, Value(0.875))});
Set(v_A, K_Finish, Get(g_Finishes, K_DarkSteel));
CallMethod(v_A, K_Lathe, {MakeArray({MakeArray({Value(0.1), Value(0.545)}), MakeArray({Value(0.21), Value(0.565)}), MakeArray({Value(0.228), Value(0.578)}), MakeArray({Value(0.225), Value(0.595)}), MakeArray({Value(0.12), Value(0.614)}), MakeArray({Value(0.0), Value(0.62)})}), Value(36.0), S_9, Value(0.0), Value(1.05), Mul(v_Side, Value(0.875))});
}
}
}
return Value();
})}})}, {K_Automatic, MakeObject({{K_Label, S_321}, {K_Reach, Value(0.52)}, {K_Height, Value(0.92)}, {K_Setback, Value(0.55)}, {K_Construct, MakeFn([=](const Value& This, Args A_) mutable -> Value {
Value v_A = A_[0];
Value v_Reach = A_[1];
Set(v_A, K_Finish, Get(g_Finishes, K_TruckPaint));
CallMethod(v_A, K_Cylinder, {MakeArray({Value(0.0), Value(0.0), Value(0.0)}), MakeArray({Add(v_Reach, Value(0.22)), Value(0.0), Value(0.0)}), Value(0.075), Value(18.0)});
CallMethod(v_A, K_Lathe, {MakeArray({MakeArray({Value(0.075), Value(0.16)}), MakeArray({Value(0.115), Value(0.17)}), MakeArray({Value(0.115), Value(0.3)}), MakeArray({Value(0.075), Value(0.31)})}), Value(20.0), S_9, Value(0.0), Value(0.0), Value(0.0)});
Value v_Face = Add(v_Reach, Value(0.52));
CallMethod(v_A, K_Box, {Sub(v_Face, Value(0.17)), Value(0.0), Value(0.0), Value(0.32), Value(0.4), Value(0.38), Value(0.05)});
Set(v_A, K_Finish, Get(g_Finishes, K_DarkSteel));
CallMethod(v_A, K_Lathe, {MakeArray({MakeArray({Value(0.075), Value(0.0)}), MakeArray({Value(0.066), Value(0.05)}), MakeArray({Value(0.02), Value(0.13)}), MakeArray({Value(0.0), Value(0.135)})}), Value(20.0), S_9, Sub(v_Face, Value(0.01)), Value(0.0), Neg(Value(0.1))});
CallMethod(v_A, K_Lathe, {MakeArray({MakeArray({Value(0.085), Value(0.004)}), MakeArray({Value(0.08), Neg(Value(0.03))}), MakeArray({Value(0.03), Neg(Value(0.12))})}), Value(20.0), S_9, Sub(v_Face, Value(0.005)), Value(0.0), Value(0.1)});
Set(v_A, K_Finish, Get(g_Finishes, K_Galvanised));
CallMethod(v_A, K_Prism, {F_FilletOutline(Value(), {MakeArray({MakeArray({Sub(v_Face, Value(0.03)), Value(0.14), Value(0.02)}), MakeArray({Add(v_Face, Value(0.18)), Value(0.21), Value(0.02)}), MakeArray({Add(v_Face, Value(0.18)), Value(0.24), Value(0.01)}), MakeArray({Sub(v_Face, Value(0.12)), Value(0.23), Value(0.03)})}), Value(3.0)}), MakeArray(Args()), Neg(Value(0.03)), Value(0.03), Value(0.006)});
Set(v_A, K_Finish, Get(g_Finishes, K_BlackEnamel));
CallMethod(v_A, K_Box, {Sub(v_Face, Value(0.12)), Neg(Value(0.27)), Value(0.0), Value(0.26), Value(0.13), Value(0.32), Value(0.025)});
Set(v_A, K_Finish, Get(g_Finishes, K_SafetyYellow));
CallMethod(v_A, K_Box, {Sub(v_Face, Value(0.2)), Value(0.21), Value(0.0), Value(0.12), Value(0.03), Value(0.12)});
Set(v_A, K_Finish, Get(g_Finishes, K_Rubber));
{
Value t385_ = Iter(MakeArray({Neg(Value(1.0)), Value(1.0)}));
for (size_t t386_ = 0u; t386_ < Length(t385_); ++t386_) {
Value v_Side = ElementAt(t385_, t386_);
CallMethod(v_A, K_Tube, {F_RoundedPath(Value(), {MakeArray({MakeArray({Value(0.0), Neg(Value(0.02)), Mul(v_Side, Value(0.2))}), MakeArray({Mul(v_Reach, Value(0.5)), Neg(Value(0.22)), Mul(v_Side, Value(0.18))}), MakeArray({Sub(v_Face, Value(0.24)), Neg(Value(0.26)), Mul(v_Side, Value(0.1))})}), Value(0.15)}), Value(0.022), Value(8.0)});
}
}
return Value();
})}})}, {K_Drawbar, MakeObject({{K_Label, S_322}, {K_Reach, Value(0.4)}, {K_Height, Value(0.84)}, {K_Setback, Value(0.5)}, {K_Construct, MakeFn([=](const Value& This, Args A_) mutable -> Value {
Value v_A = A_[0];
Value v_Reach = A_[1];
Set(v_A, K_Finish, Get(g_Finishes, K_DarkSteel));
CallMethod(v_A, K_Cylinder, {MakeArray({Value(0.0), Value(0.0), Value(0.0)}), MakeArray({Add(v_Reach, Value(0.5)), Value(0.0), Value(0.0)}), Value(0.062), Value(18.0)});
CallMethod(v_A, K_Lathe, {MakeArray({MakeArray({Value(0.062), Value(0.0)}), MakeArray({Value(0.12), Value(0.01)}), MakeArray({Value(0.125), Value(0.03)}), MakeArray({Value(0.125), Value(0.09)}), MakeArray({Value(0.12), Value(0.1)})}), Value(24.0), S_9, Add(v_Reach, Value(0.4)), Value(0.0), Value(0.0)});
{
Value v_K = Value(0.0);
for (; Lt(v_K, Value(6.0)); PostAdd(v_K, 1.0)) {
CallMethod(v_A, K_Dome, {Add(v_Reach, Value(0.4)), Mul(P2{Math_cos({Mul(v_K, Value(1.047))}), Value(0.098)}), Mul(P2{Math_sin({Mul(v_K, Value(1.047))}), Value(0.098)}), Value(0.014), Value(0.022), Neg(Value(1.0)), Value(0.0), Value(0.0), Value(6.0), Value(1.0)});
}
}
Set(v_A, K_Finish, Get(g_Finishes, K_Cable));
{
Value t387_ = Iter(MakeArray({Neg(Value(1.0)), Neg(Value(0.6)), Value(0.6), Value(1.0)}));
for (size_t t388_ = 0u; t388_ < Length(t387_); ++t388_) {
Value v_Side = ElementAt(t387_, t388_);
CallMethod(v_A, K_Tube, {F_RoundedPath(Value(), {MakeArray({MakeArray({Value(0.3), Value(0.06), Mul(v_Side, Value(0.32))}), MakeArray({Value(0.6), Sub(P2{Neg(Value(0.12)), Mul(P2{Math_abs({v_Side}), Value(0.1)})}), Mul(v_Side, Value(0.34))}), MakeArray({Add(v_Reach, Value(0.5)), Sub(P2{Neg(Value(0.16)), Mul(P2{Math_abs({v_Side}), Value(0.1)})}), Mul(v_Side, Value(0.34))})}), Value(0.2)}), Value(0.024), Value(8.0)});
}
}
return Value();
})}})}, {K_TramLink, MakeObject({{K_Label, S_323}, {K_Reach, Value(0.36)}, {K_Height, Value(0.52)}, {K_Setback, Value(0.4)}, {K_Construct, MakeFn([=](const Value& This, Args A_) mutable -> Value {
Value v_A = A_[0];
Value v_Reach = A_[1];
Set(v_A, K_Finish, Get(g_Finishes, K_DarkSteel));
CallMethod(v_A, K_Box, {Add(Mul(v_Reach, Value(0.5)), Value(0.1)), Value(0.0), Value(0.0), Add(v_Reach, Value(0.24)), Value(0.085), Value(0.07), Value(0.014)});
Set(v_A, K_Finish, Get(g_Finishes, K_CastSteel));
CallMethod(v_A, K_Lathe, {MakeArray({MakeArray({Value(0.055), Neg(Value(0.14))}), MakeArray({Value(0.065), Neg(Value(0.12))}), MakeArray({Value(0.085), Neg(Value(0.02))}), MakeArray({Value(0.115), Value(0.02)}), MakeArray({Value(0.118), Value(0.034)}), MakeArray({Value(0.098), Value(0.03)}), MakeArray({Value(0.06), Neg(Value(0.02))}), MakeArray({Value(0.05), Neg(Value(0.08))})}), Value(24.0), S_9, Add(v_Reach, Value(0.36)), Value(0.0), Value(0.0)});
CallMethod(v_A, K_Cylinder, {MakeArray({Add(v_Reach, Value(0.26)), Neg(Value(0.1)), Value(0.0)}), MakeArray({Add(v_Reach, Value(0.26)), Value(0.15), Value(0.0)}), Value(0.018), Value(9.0)});
Set(v_A, K_Finish, Get(g_Finishes, K_Rubber));
CallMethod(v_A, K_Tube, {F_RoundedPath(Value(), {MakeArray({MakeArray({Value(0.05), Value(0.05), Value(0.12)}), MakeArray({Value(0.3), Neg(Value(0.1)), Value(0.14)}), MakeArray({Add(v_Reach, Value(0.24)), Value(0.02), Value(0.08)})}), Value(0.12)}), Value(0.014), Value(7.0)});
return Value();
})}})}, {K_ArticulatedJoint, MakeObject({{K_Label, S_324}, {K_Reach, Value(0.34)}, {K_Height, Value(0.42)}, {K_Setback, Value(0.25)}, {K_Construct, MakeFn([=](const Value& This, Args A_) mutable -> Value {
Value v_A = A_[0];
Value v_Reach = A_[1];
Set(v_A, K_Finish, Get(g_Finishes, K_CastSteel));
CallMethod(v_A, K_Box, {Add(Mul(v_Reach, Value(0.5)), Value(0.1)), Value(0.0), Value(0.0), Add(v_Reach, Value(0.3)), Value(0.13), Value(0.3), Value(0.02)});
CallMethod(v_A, K_Lathe, {MakeArray({MakeArray({Value(0.0), Neg(Value(0.1))}), MakeArray({Value(0.2), Neg(Value(0.1))}), MakeArray({Value(0.21), Neg(Value(0.09))}), MakeArray({Value(0.21), Value(0.09)}), MakeArray({Value(0.2), Value(0.1)}), MakeArray({Value(0.0), Value(0.1)})}), Value(28.0), S_10, Add(v_Reach, Value(0.25)), Value(0.0), Value(0.0)});
return Value();
})}})}});
g_AtlasRows = Value(16.0);
g_AtlasColumns = Value(2.0);
Set(g_Exports_, K_CarTypes, g_CarTypes);
Set(g_Exports_, K_Consists, g_Consists);
Set(g_Exports_, K_ConstructTrain, g_ConstructTrain);
Set(g_Exports_, K_CrashFieldHeader, g_CrashFieldHeader);
Set(g_Exports_, K_CrashFieldRepository, g_CrashFieldRepository);
Set(g_Exports_, K_DamageDefinitions, g_DamageDefinitions);
Set(g_Exports_, K_FingerprintTrain, g_FingerprintTrain);
Set(g_Exports_, K_ResolveConsist, g_ResolveConsist);
}

const Value& RollingStockExports()
{
    static const bool Ready = (InitialiseModule(), true);
    (void)Ready;
    return g_Exports_;
}

} // namespace Frontier::GeometrySpace::RollingStock::Script
